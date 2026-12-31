import {
  getBaseSelector,
  getElmId,
  getThreeLeastCommonFeatures
} from './features';
import {
  fragmentMatchesIdx,
  indicesForFragment,
  matchingParents,
  siblingMatches
} from './bit-index';
import matchesSelector from '../element-matches';
import getRootNode from '../get-root-node';
import { getRelative } from '../native-props';

/*
 * Turns the precomputed page model (`precompute.js`) into a unique CSS
 * selector for one target element.
 *
 * VOCABULARY
 *
 *   FRAGMENT — one link of a selector: the constraints for a single
 *   element. No combinators inside. `computeFragment` produces one per
 *   element. The rendered form is a string like `button.cta:nth-child(3)`;
 *   the same info is also kept as a structured shape that `bit-index.js`
 *   can query — see the `Fragment` typedef below.
 *
 *   CHAIN — fragments joined by ` > ` while walking up the ancestry.
 *   E.g. `main > div.wrap > button.cta` is a 3-link chain describing
 *   "a button.cta inside a div.wrap inside a main."
 *
 *   CANDIDATE — an element that still matches the chain-so-far. Kept
 *   as a list of nodeIdx values. Starts as "every element that matches
 *   the target's own fragment" and is replaced with matching parents at
 *   every ancestor step. When the list hits length 1, we're done.
 *
 *   CLIMB — the part of a chain above one element, given the candidates
 *   that were left at that element.
 *
 * ALGORITHM (`generateSelector`)
 *
 *   1. Build the target's own fragment (`computeFragment`).
 *   2. Ask `bit-index.js` "which elements match this fragment?" — the
 *      initial candidate list.
 *   3. If exactly one candidate, return the fragment string.
 *   4. Otherwise walk up: build the parent's fragment, replace the
 *      candidate list with parents that match (`matchingParents`),
 *      prepend the parent fragment to the chain. Repeat.
 *   5. If we walk all the way to the document and still have >1
 *      candidates, return `:root > <rest>` — the outermost link becomes
 *      the document itself, which is guaranteed to be unique.
 *
 * The `_climbs` make this fast on repetitive pages: the last climb of
 * each element is kept. The cells of a table mostly leave the same
 * candidates at the table, so only the first one has to walk on from there.
 *
 * When a fragment carries `id`, the id alone already identifies the
 * element uniquely inside its root — so `tag` / `classes` / the attr
 * fields are all omitted (they'd be redundant).
 *
 * @typedef {Object} Fragment
 * @property {String}      selectorString  the rendered form, e.g.
 *                                         `button.cta:nth-child(3)`
 * @property {String}      featureString   `selectorString` without
 *                                         `:nth-child`
 * @property {String}      [id]            `#id`; when set, no other field
 *                                         except the strings is present
 * @property {String|null} [tag]           lowercase tag selector form
 * @property {String[]}    [classes]       escaped class names
 * @property {String[]|null} [exactAttrs]  exact-form atnvs, matched against
 *                                         `nodeRecord.exactAttrs`
 * @property {Array<{rawName: String, suffix: String}>|null} [suffixAttrs]
 *                                         `[href$="…"]`-style attrs, matched
 *                                         against `nodeRecord.urlAttrs`
 * @property {Number}      [nthChild]      1-indexed sibling position; only
 *                                         set when a sibling would otherwise
 *                                         match this same fragment
 *
 * @typedef {Object} Climb
 * @property {Number[]} candidates  the candidates at the element
 * @property {String}   ancestors   the chain above it, up to the last ` > `
 * @property {Boolean}  isUnique    whether the chain ends with one candidate
 */

/**
 * Build a unique CSS selector for `elm`.
 *
 * Strategy: start with the element's own fragment (tag/classes/attrs +
 * `:nth-child` if needed). If more than one node on the page matches it,
 * prepend the parent's fragment; if that's still not unique, keep walking
 * up until it is (or until we hit the root).
 *
 * Uniqueness is answered by keeping a list of candidate nodes as we walk
 * up — every ancestor step shrinks the list to those whose ancestor at
 * that level also matches. When the list gets to one, we're done. No
 * DOM query per level.
 *
 * `getShadowSelector` calls us with `(elm, options, doc)`; the `doc`
 * argument is unused here but kept for the callback contract.
 *
 * @param {Element} elm
 * @param {Object}  options
 * @param {Boolean} [options.toRoot=false]  keep walking up even after uniqueness
 * @returns {String}                        CSS selector
 */
export default function generateSelector(elm, { toRoot = false } = {}) {
  if (!axe._selectorData) {
    throw new Error('Expect axe._selectorData to be set up');
  }
  const selectorData = axe._selectorData;
  const observer = selectorData._treeObserver;
  if (observer?.takeRecords().length) {
    observer.disconnect();
    selectorData._treeObserver = null;
  }
  const elmToIdx = selectorData._elmToIdx;
  const targetIdx = elmToIdx.get(elm);
  if (targetIdx === undefined) {
    // Element wasn't found while walking the DOM tree.
    return getElmId(elm) || getBaseSelector(elm);
  }

  const { _nodeRecords: nodeRecords } = selectorData;
  const selectors = (selectorData._selectors ??= []);
  const canReuse = !toRoot && selectorData._treeObserver;
  if (canReuse && selectors[targetIdx] !== undefined) {
    return selectors[targetIdx];
  }

  const { rootId } = nodeRecords[targetIdx];
  const climbs = canReuse ? (selectorData._climbs ??= []) : [];
  const targetFragment = computeFragment(elm, targetIdx, selectorData);
  let candidates = indicesForFragment(targetFragment, selectorData, rootId);
  if (!candidates.length) {
    return liveSelector(elm, toRoot, selectorData);
  }
  let curElm = elm;
  let nodeIdx = targetIdx;
  let knownClimb;
  const steps = [];
  while (candidates.length > 1 || toRoot) {
    knownClimb = getKnownClimb(climbs, nodeIdx, candidates);
    if (knownClimb) {
      break;
    }
    const step = { nodeIdx, candidates, link: '' };
    const parent = getParentRecord(nodeIdx, selectorData);
    if (parent) {
      nodeIdx = nodeRecords[nodeIdx].parentIdx;
      curElm = parent.elm;
    } else {
      curElm = getRelative(curElm, 'parentElement');
      nodeIdx = elmToIdx.get(curElm);
    }
    if (!curElm) {
      break;
    }
    const fragment = computeFragment(curElm, nodeIdx, selectorData);
    candidates = matchingParents(candidates, fragment, selectorData, rootId);
    if (nodeIdx === undefined || !candidates.length) {
      return liveSelector(elm, toRoot, selectorData);
    }
    step.link = fragment.selectorString + ' > ';
    steps.push(step);
  }

  let ancestors = knownClimb?.ancestors ?? '';
  const isUnique = knownClimb?.isUnique ?? candidates.length === 1;
  for (const step of steps.reverse()) {
    ancestors += step.link;
    if (step.nodeIdx !== undefined) {
      climbs[step.nodeIdx] = {
        candidates: step.candidates,
        ancestors,
        isUnique
      };
    }
  }

  const fullSelector = ancestors + targetFragment.selectorString;
  const selector = isUnique ? fullSelector : getRootSelector(fullSelector);
  if (canReuse) {
    selectors[targetIdx] = selector;
  }
  return selector;
}

function liveSelector(elm, toRoot, selectorData) {
  const root = getRootNode(elm);
  let selector = '';
  while (elm) {
    const idx = selectorData._elmToIdx.get(elm);
    const { selectorString } = buildFragment(elm, idx, selectorData);
    selector = selector ? selectorString + ' > ' + selector : selectorString;
    if (!toRoot && root.querySelectorAll(selector).length === 1) {
      return selector;
    }
    elm = getRelative(elm, 'parentElement');
  }
  return root.querySelectorAll(selector).length === 1
    ? selector
    : getRootSelector(selector);
}

function getKnownClimb(climbs, nodeIdx, candidates) {
  const climb = climbs[nodeIdx];
  if (climb?.candidates.length !== candidates.length) {
    return;
  }
  for (let i = 0; i < candidates.length; i++) {
    if (climb.candidates[i] !== candidates[i]) {
      return;
    }
  }
  return climb;
}

/**
 * Build the selector fragment for one element — the one link of the chain
 * that describes just this element, like `button.foo:nth-child(3)`.
 *
 * The output is both the string form (what ends up in the final selector)
 * and the parts broken out (tag / classes / exact attrs / suffix attrs /
 * nth-child) because match-time code needs them separately and would
 * otherwise have to re-parse.
 *
 * The result is cached per element because `generateSelector` walks up the
 * tree and asks about the same ancestors over and over — once per target
 * that shares those ancestors. Cache by nodeIdx; elements that were never
 * walked (not in `_elmToIdx`) are not cached.
 *
 * @param {Element}      elm
 * @param {Number|undefined} nodeIdx
 * @param {SelectorData} selectorData
 * @returns {Fragment}
 */
function computeFragment(elm, nodeIdx, selectorData) {
  if (!selectorData._treeObserver) {
    return buildFragment(elm, nodeIdx, selectorData);
  }
  let cache = selectorData._computeFragmentCache;
  if (!cache) {
    cache = selectorData._computeFragmentCache = [];
  }
  if (nodeIdx !== undefined) {
    const cached = cache[nodeIdx];
    if (cached) {
      return cached;
    }
  }

  const fragment = buildFragment(elm, nodeIdx, selectorData);
  if (nodeIdx !== undefined) {
    cache[nodeIdx] = fragment;
  }
  return fragment;
}

/**
 * Build the uncached selector fragment for one element.
 *
 * @param {Element}      elm
 * @param {Number|undefined} nodeIdx
 * @param {SelectorData} selectorData
 * @returns {Fragment}
 */
function buildFragment(elm, nodeIdx, selectorData) {
  const record = selectorData._nodeRecords[nodeIdx];
  const id = record?.id === null ? undefined : getElmId(elm);
  if (id) {
    return { id, selectorString: id, featureString: id };
  }
  return withNthChildIfNeeded(
    elm,
    nodeIdx,
    getFeatureFragment(elm, record, selectorData),
    selectorData
  );
}

function getFeatureFragment(elm, record, selectorData) {
  if (!record || record.featureAttrs.length) {
    return createFeatureFragment(elm, selectorData);
  }
  const { classes, nodeName } = record;
  const cache = (selectorData._classFragments ??= new Map());
  let fragments = cache.get(classes);
  if (!fragments) {
    fragments = new Map();
    cache.set(classes, fragments);
  }
  let fragment = fragments.get(nodeName);
  if (!fragment) {
    fragment = createFeatureFragment(elm, selectorData);
    fragments.set(nodeName, fragment);
  }
  return fragment;
}

function createFeatureFragment(elm, selectorData) {
  const { selectorString, tag, features } = getThreeLeastCommonFeatures(
    elm,
    selectorData
  );
  const { classes, exactAttrs, suffixAttrs } = classifyFeatures(
    features,
    selectorData._suffixInfo
  );
  return {
    selectorString,
    featureString: selectorString,
    tag,
    classes,
    exactAttrs,
    suffixAttrs
  };
}

/**
 * Split picked features into the match-time shape: classes, exact
 * attribute selectors, and suffix (`$=`) attribute selectors.
 *
 * Two flavors of attribute selector need different treatment at match
 * time: `name="value"` (exact match, answered from the precomputed
 * bitmap) and `name$="value"` (suffix match, answered by comparing
 * the raw URL). Splitting them here once means the match-time code
 * doesn't have to reclassify on every check.
 *
 * We can't sniff for `$="` inside the atnv — an attribute name that
 * ends in `$` (e.g. Polymer's `attr$="…"` binding syntax left in
 * serialized markup) escapes to `\$="…"`, which trips the same
 * check. `_suffixInfo` is the authoritative record of which atnvs
 * are suffix-form; we populated it in `collectNodeAttrs`, where the
 * form was known unambiguously.
 *
 * @param {Feature[]} features
 * @param {Map<String, {rawName: String, suffix: String}>} suffixInfo
 * @returns {{classes: String[], exactAttrs: String[]|null, suffixAttrs: Array<{rawName: String, suffix: String}>|null}}
 */
function classifyFeatures(features, suffixInfo) {
  const classes = [];
  let exactAttrs = null;
  let suffixAttrs = null;
  for (let i = 0; i < features.length; i++) {
    const feature = features[i];
    if (feature.kind === 'class') {
      classes.push(feature.name);
      continue;
    }
    const suffixAttr = suffixInfo.get(feature.name);
    if (suffixAttr) {
      if (!suffixAttrs) {
        suffixAttrs = [];
      }
      suffixAttrs.push(suffixAttr);
    } else {
      if (!exactAttrs) {
        exactAttrs = [];
      }
      exactAttrs.push(feature.name);
    }
  }
  return { classes, exactAttrs, suffixAttrs };
}

/**
 * If a sibling also matches this fragment, append `:nth-child(N)` so the
 * fragment is unique among its DOM siblings.
 *
 * @param {Element}      elm
 * @param {Number|undefined} nodeIdx
 * @param {Fragment}     fragment
 * @param {SelectorData} selectorData
 * @returns {Fragment}   `fragment` unchanged, or a new one with `:nth-child`
 */
function withNthChildIfNeeded(elm, nodeIdx, fragment, selectorData) {
  const nthChild = getSiblingPosition(elm, nodeIdx, fragment, selectorData);
  if (!nthChild) {
    return fragment;
  }

  return {
    ...fragment,
    selectorString: fragment.selectorString + ':nth-child(' + nthChild + ')',
    nthChild
  };
}

function getSiblingPosition(elm, nodeIdx, fragment, selectorData) {
  const { _elmToIdx: elmToIdx } = selectorData;
  if (getParentRecord(nodeIdx, selectorData)) {
    return siblingMatches(nodeIdx, fragment, selectorData)
      ? selectorData._nodeRecords[nodeIdx].nthChild
      : undefined;
  }

  const parentNode = getRelative(elm, 'parentNode');
  const siblings = parentNode && getRelative(parentNode, 'children');
  for (let i = 0; i < siblings?.length; i++) {
    const sibling = siblings[i];
    const siblingIdx = elmToIdx.get(sibling);
    if (
      sibling !== elm &&
      (siblingIdx === undefined
        ? matchesSelector(sibling, fragment.selectorString)
        : fragmentMatchesIdx(fragment, siblingIdx, selectorData))
    ) {
      return Array.prototype.indexOf.call(siblings, elm) + 1;
    }
  }
}

function getParentRecord(
  nodeIdx,
  { _nodeRecords: nodeRecords, _treeObserver }
) {
  if (!_treeObserver) {
    return;
  }
  const parent = nodeRecords[nodeRecords[nodeIdx]?.parentIdx];
  return parent?.rootId === nodeRecords[nodeIdx]?.rootId ? parent : undefined;
}

function getRootSelector(selector) {
  const childPos = selector.indexOf(' > ');
  if (childPos !== -1) {
    return ':root' + selector.substring(childPos);
  }
  return ':root';
}
