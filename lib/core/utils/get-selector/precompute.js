import escapeSelector from '../escape-selector';
import getNodeAttributes from '../get-node-attributes';
import {
  getAttributeNameValue,
  filterAttributes,
  isFeatureName,
  isUrlAttribute
} from './attr-format';
import { getBaseSelector } from './features';
import { createWalker, hidesChildNodes } from '../get-element-source';
import { listToBits } from './bit-index';
import memoize from '../../imports/memoize';
import {
  callNative,
  getNativeProp,
  getNodeName,
  getNodeType,
  getRelative
} from '../native-props';

const noKeys = [];

/*
 * One pass over the DOM at `axe.setup()` time, producing every lookup
 * table that `generate.js` and `bit-index.js` read later.
 *
 * The point: shift work OUT of the per-element hot path
 * (`generateSelector` runs thousands of times per `axe.run`) and INTO
 * this one-time walk. Anything a selector query might need to know
 * about an element should be a memory lookup after this file runs,
 * not a DOM traversal.
 *
 * INPUT: `domTree` — axe's virtual DOM tree (built earlier by
 * `getFlattenedTree`). Each entry is a `VirtualNode` wrapping a real
 * DOM Element; `current.actualNode` is the Element, `current.children`
 * is the virtual children.
 *
 * The walks are iterative (not recursive) because deeply-nested pages
 * would blow the call stack — `currentLevel` holds the frontier we're
 * popping from, `stack` holds the parent frontiers we'll return to
 * after diving into a subtree. Parents are recorded before children
 * so `parentIdxOf` can resolve the parent from `_elmToIdx`.
 *
 * DROPPED DOM. Flatten-tree drops several classes of element:
 * unslotted light-DOM children of a shadow host, the `<slot>`
 * elements themselves, slot fallback content when a slot has assigned
 * nodes, and whatever gets added to that list next. All of them are
 * invisible to axe's rule pipeline (`select(...)` never returns them,
 * no rule ever reports them) so they never get a selector generated
 * FOR them — but they still exist for `querySelectorAll`, so a
 * fragment that looks unique against the flat tree ("1 img matches
 * `img[src="x.png"]`") could still match two elements in the live DOM
 * and the returned selector would resolve to the wrong one.
 *
 * Rather than enumerate the drop-sites and revisit this file every
 * time flatten-tree changes, the second pass is exhaustive by
 * construction: for each root in `_rootMap`, iterate
 * `root.querySelectorAll('*')` and record any element the flat-tree
 * walk missed. `querySelectorAll` returns document order, so an
 * element's parent is always already recorded — real, or phantom from
 * earlier in the same pass — and parent lookup works uniformly.
 *
 * Phantoms get a full `_nodeRecords` entry (same shape as flat-tree
 * nodes) and go into every lookup table, so downstream code treats
 * them uniformly: chain-walking resolves through unslotted subtrees
 * and slot fallback markup alike, and a `<slot id="x">` can be named
 * by `#x` just as it could when uniqueness was answered by
 * `querySelectorAll`. That parity is the requirement — the precomputed
 * tables have to produce the selector the DOM would have produced, and
 * `querySelectorAll` has never cared whether flatten-tree kept an
 * element.
 *
 * PIPELINE. `getSelectorData` is six named steps:
 *   1. `createIndexState`       — empty `selectorData` + accumulators
 *   2. `walkFlatTree`           — record every flattened-tree element
 *   3. `seedPhantomsFromRoots`  — record what flatten-tree dropped
 *   4. `repairMissingParents`   — re-resolve `parentIdx: -1` records
 *   5. `recordPositions`        — number the children of each parent
 *   6. `buildIndexes`           — lists → bitmaps, flatten `_parentOf`,
 *                                 drop non-unique ids from `_idToIdx`
 *
 * Flat-tree and phantom nodes share `indexElement` (lists, id tables,
 * NodeRecord) and are indistinguishable once recorded, apart from the
 * public frequency counts, which only flat-tree nodes feed. Otherwise
 * they differ only in how they were found and in how their parent is
 * resolved.
 *
 * OUTPUT: a `SelectorData` object — see the typedef below.
 *
 * A "bitmap" here is a `Uint32Array` with one bit per node; see the top
 * of `bit-index.js` for what they are and how they're queried.
 *
 * @typedef {Object} SelectorData
 *
 * Public counts (feature selection in `features.js` reads these).
 * Flattened-tree elements only — see `indexElement` for why phantoms
 * are left out:
 * @property {Object<String, Number>} classes      per-page count by class name
 * @property {Object<String, Number>} tags         per-page count by nodeName
 * @property {Object<String, Number>} attributes   per-page count by atnv
 *
 * Per-element records:
 * @property {NodeRecord[]}            _nodeRecords   keyed by nodeIdx
 * @property {Map<Element, Number>}    _elmToIdx     Element → nodeIdx
 *
 * Bitmap indexes:
 * @property {function(String): Uint32Array} _tagBits    which nodes have this tag
 * @property {function(String): Uint32Array} _classBits  ... this class
 * @property {function(String): Uint32Array} _attrBits   ... this exact-form atnv
 * @property {Uint32Array[]}               _rootBits    which nodes live in
 *                                         root N, so selector queries don't
 *                                         leak across shadow boundaries
 * @property {Map<Node, Number>}           _rootMap     root node → rootId
 * @property {Number}                      _wordCount   Uint32 words per bitmap
 *
 * Id lookup (avoids `querySelectorAll('#foo')` at query time):
 * @property {Array<Object<String, Number>>} _idToIdx   [rootId][idSel] → the
 *                                         nodeIdx of the sole matching element.
 *                                         Every recorded element is eligible,
 *                                         phantoms included, so this answers
 *                                         exactly what `querySelectorAll` on
 *                                         the root would
 * @property {Array<Object<String, Number>>} _idCounts  [rootId][idSel] → how
 *                                         many times this id appears in this
 *                                         root. Only `pruneDuplicateIds`
 *                                         reads it — it's how `_idToIdx`
 *                                         learns which entries to drop
 *
 * Ancestor walk helpers:
 * @property {Int32Array} _parentOf    `nodeRecord.parentIdx` per nodeIdx, for
 *                                     the chain walk in `generate.js`
 * @property {Int32Array} _nthChildOf  `nodeRecord.nthChild` per nodeIdx
 * @property {Int32Array} _firstChildOf  lowest nodeIdx of a child per nodeIdx
 * @property {Int32Array} _lastChildOf   highest nodeIdx of a child per nodeIdx
 * @property {Int32Array|undefined} _sourceLengths  the least length of outerHTML
 *                                     per nodeIdx, if the page has one root
 * @property {Map<String, {rawName: String, suffix: String}>} _suffixInfo
 *                                     keyed by atnv, for suffix-form atnvs
 *                                     only, so `computeFragment` can classify
 *                                     without sniffing for `$="`
 */

/**
 * Everything the selector generator needs to know about one element,
 * flattened so match-time code never has to touch the DOM.
 *
 * @typedef {Object} NodeRecord
 * @property {Element}      elm           the real DOM Element
 * @property {String}       nodeName      uppercase HTML name (e.g. "BUTTON") —
 *                                        keys `selectorData.tags` counts
 * @property {String}       tag           lowercase tag selector form
 *                                        (e.g. "button") — keys `_tagBits`
 *                                        and appears in emitted selectors
 * @property {String|null}  id            `#id` selector string, or null
 * @property {String[]}     classes       escaped class names on this element
 * @property {String[]}     featureAttrs  filter-passing atnvs, both forms;
 *                                        feeds feature selection
 * @property {String[]}     exactAttrs    exact-form atnvs only; compared
 *                                        against `fragment.exactAttrs`
 * @property {Object|null}  urlAttrs      raw URL values keyed by raw attribute
 *                                        name (`{ href: '…', src: '…' }`) for
 *                                        suffix-form attrs, or null
 * @property {Number}       nthChild      1-indexed position among element
 *                                        siblings; 0 if disconnected
 * @property {Number}       parentIdx     nodeIdx of the parent, or -1
 * @property {Number}       rootId        which root this element lives in
 *                                        (0 = main document, 1+ = shadow roots)
 * @property {Boolean}      hidesChildNodes  whether outerHTML leaves out the
 *                                        child nodes
 * @property {Number}       sourceLength  a part of the length of outerHTML: the
 *                                        tag, the attributes that were read, and
 *                                        the text and comment nodes
 */

/**
 * The mutable state of one `getSelectorData` run: the `SelectorData`
 * under construction plus the accumulators that only exist during the
 * walk. Bitmaps can't be sized until the node count is final, so each
 * `*Lists` map collects member nodeIdx values as plain arrays and
 * `buildIndexes` converts them at the end.
 *
 * @typedef {Object} IndexState
 * @property {SelectorData}            selectorData
 * @property {Array<Number[]>}         rootLists     nodeIdxs by rootId
 * @property {Array<NodeList>}         rootElms      elements by rootId
 * @property {Boolean}                 hasPhantoms   whether the flat-tree walk
 *                                                   missed an element
 *
 * Pages repeat the same few values, so these are only worked out once:
 * @property {Map<String, ValueGroup>} tagGroups     by nodeName
 * @property {Map<String, ValueGroup>} classGroups   by class attribute
 * @property {Map<String, Object>}     attrNames     by attribute name: whether
 *                                                   it is a URL or a feature,
 *                                                   and a ValueGroup by value
 *
 * The elements that share a nodeName, a class attribute, or an attribute with
 * its value:
 * @typedef {Object} ValueGroup
 * @property {String[]} keys      the tag selector, the class names, or the atnv
 *                                if it is a feature
 * @property {Number[]} nodeIdxs  the elements
 * @property {Number}   count     how many of them count as features
 */

/**
 * Walk the whole page once and record everything the selector generator will
 * ever need to know about it. The point is to move as much work as possible
 * out of the per-element hot path (`generateSelector`, which runs thousands
 * of times per axe.run) and into this one-time setup.
 *
 * @param {Object} domTree     The root node of the virtual DOM tree
 * @returns {SelectorData}     Frequency counts + fast-lookup tables
 */
export function getSelectorData(domTree, { reusedTree = false } = {}) {
  const state = createIndexState(reusedTree);
  walkFlatTree(domTree, state);
  seedPhantomsFromRoots(state);
  repairMissingParents(state);
  recordPositions(state);
  buildIndexes(state);
  return state.selectorData;
}

/**
 * Allocate the output `SelectorData` plus the walk-only accumulators.
 *
 * @returns {IndexState}
 */
function createIndexState(reusedTree) {
  return {
    reusedTree,
    selectorData: {
      classes: {},
      tags: {},
      attributes: {},
      _nodeRecords: [],
      _elmToIdx: new Map(),
      _tagBits: null,
      _classBits: null,
      _attrBits: null,
      _rootMap: new Map(),
      _rootBits: [],
      _idCounts: [],
      _idToIdx: [],
      _suffixInfo: new Map(),
      _wordCount: 0
    },
    rootLists: [],
    rootElms: [],
    hasPhantoms: false,
    tagGroups: new Map(),
    classGroups: new Map(),
    attrNames: new Map()
  };
}

/**
 * Iterative DFS of the flattened virtual tree, in document order. Skip
 * non-elements.
 *
 * @param {Object}       domTree
 * @param {IndexState} state
 */
function walkFlatTree(domTree, state) {
  const stack = Array.isArray(domTree) ? domTree.slice().reverse() : [domTree];
  while (stack.length) {
    const treeNode = stack.pop();
    if (treeNode.props.nodeType !== 1) {
      continue;
    }
    const node = treeNode.actualNode;
    const attrNames = state.reusedTree
      ? getNativeProp(node, 'getAttributeNames').call(node)
      : treeNode.attrNames;
    const record = recordFlatTreeElement(node, attrNames, state);
    const { children } = treeNode;
    for (let i = children.length - 1; i >= 0; i--) {
      const { props, actualNode } = children[i];
      if (props.nodeType === 1) {
        stack.push(children[i]);
      } else if (!record.hidesChildNodes) {
        record.sourceLength += actualNode.length;
      }
    }
  }
}

/**
 * Record a flattened-tree element: index it and enter it in `_elmToIdx`.
 *
 * @param {Element}      node
 * @param {String[]}     attrNames
 * @param {IndexState} state
 * @returns {NodeRecord}
 */
function recordFlatTreeElement(node, attrNames, state) {
  const { selectorData } = state;
  const nodeIdx = selectorData._nodeRecords.length;
  const parentIdx = parentIdxOf(node, state);
  const rootId =
    parentIdx === -1
      ? ensureRoot(node, state)
      : selectorData._nodeRecords[parentIdx].rootId;

  const record = indexElement(
    node,
    attrNames,
    nodeIdx,
    { parentIdx, rootId, countFeatures: true },
    state
  );
  selectorData._elmToIdx.set(node, nodeIdx);
  selectorData._nodeRecords.push(record);
  // Register an open shadow root as its own `_rootMap` entry so the
  // phantom pass walks it. Done here rather than relying on the
  // rootIds of shadow-scoped elements: a shadow root whose contents
  // flatten-tree dropped entirely (say it holds only a
  // `<slot name="none">`) has no element to derive a rootId from.
  if (node.shadowRoot) {
    rootIdFor(node.shadowRoot, state);
  }
  return record;
}

/**
 * DOM parent's nodeIdx, or -1 if the parent was not walked (document,
 * ShadowRoot, disconnected). Relies on parent-before-child walk order.
 *
 * @param {Element}      node
 * @param {IndexState} state
 * @returns {Number}
 */
function parentIdxOf(node, state) {
  const domParent = getRelative(node, 'parentNode');
  if (!domParent) {
    return -1;
  }
  const parentIdx = state.selectorData._elmToIdx.get(domParent);
  return parentIdx !== undefined ? parentIdx : -1;
}

/**
 * Numeric id for the node's root (0 = main document, 1+ = shadow
 * roots), creating the per-root tables on first sight.
 *
 * @param {Element}      node
 * @param {IndexState} state
 * @returns {Number}
 */
function ensureRoot(node, state) {
  const root =
    (node.getRootNode && callNative(node, 'getRootNode')) || document;
  return rootIdFor(root, state);
}

/**
 * Numeric id for a root node itself, allocating its per-root tables on
 * first sight. Split out from `ensureRoot` so a shadow root can be
 * registered directly, without an element to resolve it from.
 *
 * @param {Document|ShadowRoot} root
 * @param {IndexState}          state
 * @returns {Number}
 */
function rootIdFor(root, state) {
  const { selectorData, rootLists } = state;
  let rootId = selectorData._rootMap.get(root);
  if (rootId !== undefined) {
    return rootId;
  }
  rootId = selectorData._rootMap.size;
  selectorData._rootMap.set(root, rootId);
  rootLists[rootId] = [];
  selectorData._idCounts[rootId] = {};
  selectorData._idToIdx[rootId] = {};
  return rootId;
}

/**
 * Count this element's tag / classes / attrs / id, add it to the
 * reverse-index lists, and return its `NodeRecord`. Shared by
 * flat-tree and phantom nodes; they are indistinguishable afterwards
 * except in the public frequency counts, which only flat-tree nodes
 * feed. Selectors are compared across axe runs, so the counts that
 * drive feature selection have to reflect the same set of elements
 * axe reports on — a phantom would shift which class or attribute
 * gets picked and rewrite the selector string. Uniqueness is a
 * separate question, answered by the bitmaps and id tables, which
 * phantoms do feed.
 *
 * @param {Element}      node
 * @param {String[]}     attrNames
 * @param {Number}       nodeIdx
 * @param {Object}       placement
 * @param {Number}       placement.parentIdx
 * @param {Number}       placement.rootId
 * @param {Boolean}      placement.countFeatures  add to the public
 *                                                frequency maps
 * @param {IndexState} state
 * @returns {NodeRecord}
 */
function indexElement(
  node,
  attrNames,
  nodeIdx,
  { parentIdx, rootId, countFeatures },
  state
) {
  const { selectorData, tagGroups, rootLists } = state;
  const nodeName = getNodeName(node);
  // `nodeName` is uppercase in HTML but selector strings are lowercase
  // (`button`, not `BUTTON`). Store both: `nodeName` keys the frequency
  // map, `tag` keys the bitmap so match-time comparisons need no
  // case conversion.
  let tagGroup = tagGroups.get(nodeName);
  if (!tagGroup) {
    tagGroup = createGroup([getBaseSelector(node)]);
    tagGroup.hidesChildNodes = hidesChildNodes(node);
    tagGroups.set(nodeName, tagGroup);
  }
  addToGroup(tagGroup, nodeIdx, countFeatures);

  const record = {
    elm: node,
    nodeName,
    tag: tagGroup.keys[0],
    id: null,
    classes: noKeys,
    featureAttrs: noKeys,
    exactAttrs: noKeys,
    urlAttrs: null,
    nthChild: 0,
    parentIdx,
    rootId,
    hidesChildNodes: tagGroup.hidesChildNodes,
    sourceLength: nodeName.length + 2
  };
  if (attrNames.length) {
    collectNodeAttrs(record, attrNames, nodeIdx, countFeatures, state);
  }
  if (record.id) {
    const rootIds = selectorData._idCounts[rootId];
    rootIds[record.id] = (rootIds[record.id] || 0) + 1;
    // Last writer wins, which is fine: an id claimed by more than one
    // element is dropped wholesale by `pruneDuplicateIds`, so the only
    // entries that survive are the ones with a single claimant.
    selectorData._idToIdx[rootId][record.id] = nodeIdx;
  }
  rootLists[rootId].push(nodeIdx);
  return record;
}

/**
 * Escaped class names on this element, which is added to the group of
 * elements with the same class attribute.
 *
 * @param {NodeRecord}   record
 * @param {Number}       nodeIdx
 * @param {Boolean}      countFeatures
 * @param {IndexState} state
 * @returns {String[]}
 */
function collectNodeClasses(record, nodeIdx, countFeatures, state) {
  const { elm, tag } = record;
  const value = (
    window.Element?.prototype?.getAttributeNS ?? elm.getAttributeNS
  ).call(elm, null, 'class');
  if (value === null) {
    return noKeys;
  }
  record.sourceLength += value.length;
  let group = state.classGroups.get(value);
  if (!group || tag === 'form') {
    const { classList } = elm;
    if (typeof classList?.length !== 'number') {
      return noKeys;
    }
    group ??= createGroup([...classList].map(escapeSelector));
    state.classGroups.set(value, group);
  }
  addToGroup(group, nodeIdx, countFeatures);
  return group.keys;
}

function createGroup(keys) {
  return { keys, nodeIdxs: [], count: 0 };
}

function addToGroup(group, nodeIdx, countFeatures) {
  group.nodeIdxs.push(nodeIdx);
  if (countFeatures) {
    group.count++;
  }
}

/**
 * Read every attribute on the node and record it so later lookups
 * don't have to touch the DOM again:
 *
 *   - `id` and `classes`
 *   - `featureAttrs` / `exactAttrs` — this element's filter-passing
 *     atnvs (feature selection) and exact-form atnvs (fragment matching)
 *   - the group of elements with the same attribute and value
 *
 * Href/src attributes match by "does the URL end with this string?"
 * rather than exact equality, so we also keep `urlAttrs` (raw
 * values keyed by raw attribute name) to check at query time.
 *
 * @param {NodeRecord}   record
 * @param {String[]}     attrNames
 * @param {Number}       nodeIdx
 * @param {Boolean}      countFeatures
 * @param {IndexState} state
 */
function collectNodeAttrs(record, attrNames, nodeIdx, countFeatures, state) {
  let hasClass = false;
  for (let i = 0; i < attrNames.length; i++) {
    const nameInfo = getNameInfo(attrNames[i], state);
    record.sourceLength += attrNames[i].length + 4;
    if (!nameInfo.isFeature && !nameInfo.isUrl) {
      if (attrNames[i] === 'id' && !record.id) {
        const id = readAttr(record.elm, 'id');
        record.id = id ? '#' + escapeSelector(id) : null;
      }
      hasClass ||= attrNames[i] === 'class';
      continue;
    }
    const value = getAttrValue(record.elm, attrNames, i, nameInfo.isUrl);
    record.sourceLength += value.length;
    const name = attrNames[i];
    const repeatedUrl = nameInfo.isUrl && attrNames.indexOf(name) !== i;
    const key = repeatedUrl ? Symbol(name) : value;
    let group = nameInfo.groups.get(key);
    if (!group) {
      const selectorValue = repeatedUrl
        ? (readAttr(record.elm, name) ?? value)
        : value;
      group = createAttrGroup(name, value, nameInfo, selectorValue);
      nameInfo.groups.set(key, group);
    }
    if (!group.attr) {
      continue;
    }
    const { atnv, isSuffix, rawName, suffix } = group.attr;

    if (isSuffix) {
      // Href/src attributes are selected in CSS by URL suffix (`[href$="X"]`
      // means "any element whose href ends with X"). We can't precompute
      // that as a lookup table — every possible suffix would need its own
      // entry. Instead, stash the raw value here and check `endsWith` when
      // the query actually happens.
      //
      // urlAttrs must be populated unconditionally (not gated on the filter
      // below): suffix matching is many-to-one, so a value too long to be
      // a feature on THIS element can still match some other node's
      // `[href$="…"]` fragment.
      record.urlAttrs ??= {};
      record.urlAttrs[rawName] = value;
      const { _suffixInfo } = state.selectorData;
      if (!_suffixInfo.has(atnv)) {
        _suffixInfo.set(atnv, { rawName, suffix });
      }
    }
    // Only "interesting" attributes (short values, not on the ignored list)
    // count toward the per-page attribute frequency. Those counts drive
    // which features get picked for the selector, so the filter has to
    // match what feature selection expects.
    //
    // The exact-atnv reverse index is gated behind the same filter: an
    // attribute that can never be picked as a feature can never be
    // queried through `_attrBits`, so indexing it would only bloat memory.
    // Same atnv implies same name+value, so the filter verdict is the
    // same for every occurrence.
    if (group.keys.length) {
      addToGroup(group, nodeIdx, countFeatures);
      record.featureAttrs = addKey(record.featureAttrs, atnv);
      if (!isSuffix) {
        record.exactAttrs = addKey(record.exactAttrs, atnv);
      }
    }
  }
  if (hasClass) {
    record.classes = collectNodeClasses(record, nodeIdx, countFeatures, state);
  }
}

function addKey(keys, key) {
  if (keys === noKeys) {
    return [key];
  }
  keys.push(key);
  return keys;
}

function getNameInfo(name, { attrNames }) {
  let nameInfo = attrNames.get(name);
  if (!nameInfo) {
    nameInfo = {
      isFeature: isFeatureName(name),
      isUrl: isUrlAttribute(name),
      groups: new Map()
    };
    attrNames.set(name, nameInfo);
  }
  return nameInfo;
}

function createAttrGroup(name, value, { isUrl }, selectorValue) {
  const isFeature = filterAttributes({ name, value });
  const attr =
    isFeature || isUrl ? getAttributeNameValue(name, selectorValue) : null;
  return { ...createGroup(isFeature ? [attr.atnv] : []), attr };
}

export function getAttrValue(node, attrNames, index, isUrl = false) {
  const name = attrNames[index];
  let value;
  if (attrNames.indexOf(name) === attrNames.lastIndexOf(name)) {
    const getAttributeNS =
      window.Element?.prototype?.getAttributeNS ?? node.getAttributeNS;
    value = isUrl
      ? readAttr(node, name)
      : getAttributeNS.call(node, null, name);
  }
  return value ?? getNodeAttributes(node)[index].value;
}

function readAttr(node, name) {
  return typeof node.getAttribute === 'function'
    ? node.getAttribute(name)
    : callNative(node, 'getAttribute', name);
}

/**
 * Append `value` to the array stored at `map.get(key)`, creating
 * the array on first use.
 *
 * @param {Map}    map
 * @param {String} key
 * @param {*}      value
 */
function pushToList(map, key, value) {
  let list = map.get(key);
  if (!list) {
    list = [];
    map.set(key, list);
  }
  list.push(value);
}

/**
 * Copy the relations of the nodes into typed arrays. Typed-array reads are
 * meaningfully cheaper than `nodeRecords[i].parentIdx` in the
 * per-candidate loop that walks up the tree.
 *
 * @param {NodeRecord[]} nodeRecords
 * @returns {Object<String, Int32Array>}
 */
function relationArrays(nodeRecords) {
  const { length } = nodeRecords;
  const _parentOf = new Int32Array(length);
  const _nthChildOf = new Int32Array(length);
  const _firstChildOf = new Int32Array(length).fill(length);
  const _lastChildOf = new Int32Array(length);
  for (let i = 0; i < length; i++) {
    const { parentIdx, nthChild } = nodeRecords[i];
    _parentOf[i] = parentIdx;
    _nthChildOf[i] = nthChild;
    if (parentIdx !== -1) {
      _firstChildOf[parentIdx] = Math.min(_firstChildOf[parentIdx], i);
      _lastChildOf[parentIdx] = i;
    }
  }
  return { _parentOf, _nthChildOf, _firstChildOf, _lastChildOf };
}

function addUpSourceLengths(selectorData) {
  const { _nodeRecords: nodeRecords, _parentOf } = selectorData;
  addComments(selectorData);
  const lengths = new Int32Array(nodeRecords.length);
  for (let i = nodeRecords.length - 1; i >= 0; i--) {
    const { sourceLength, hidesChildNodes: isLeaf } = nodeRecords[i];
    lengths[i] = isLeaf ? sourceLength : lengths[i] + sourceLength;
    if (_parentOf[i] !== -1) {
      lengths[_parentOf[i]] += lengths[i];
    }
  }
  return lengths;
}

function addComments({ _nodeRecords: nodeRecords, _elmToIdx, _rootMap }) {
  const [root] = _rootMap.keys();
  const walker = createWalker(root, window.NodeFilter.SHOW_COMMENT);
  let comment;
  while ((comment = walker.nextNode())) {
    const record = nodeRecords[_elmToIdx.get(comment.parentNode)];
    if (record && !record.hidesChildNodes) {
      record.sourceLength += comment.length;
    }
  }
}

/**
 * Ids that appear more than once in their root aren't usable as
 * unique selectors, so drop them from the "id → node" map. This is what
 * lets `getElmId` treat a hit in `_idToIdx` as proof of uniqueness.
 *
 * @param {SelectorData} selectorData
 */
function pruneDuplicateIds(selectorData) {
  for (let rootId = 0; rootId < selectorData._idToIdx.length; rootId++) {
    const counts = selectorData._idCounts[rootId];
    const idToIdx = selectorData._idToIdx[rootId];
    for (const idSel in idToIdx) {
      if (counts[idSel] !== 1) {
        delete idToIdx[idSel];
      }
    }
  }
}

/**
 * Record every element the CSS engine can see that the flat-tree walk
 * didn't. One `querySelectorAll('*')` per known root, which is
 * exhaustive by construction — see DROPPED DOM in the top-of-file
 * block for why that beats enumerating the drop-sites.
 *
 * Phantoms go into `_elmToIdx` and every other lookup table, so parent
 * lookup succeeds on phantom-to-phantom chains and the ancestor filter
 * works through unslotted subtrees and slot fallback markup alike.
 *
 * @param {IndexState} state
 */
function seedPhantomsFromRoots(state) {
  const { selectorData } = state;
  for (const [rootNode, rootId] of selectorData._rootMap) {
    if (!rootNode.querySelectorAll) {
      continue;
    }
    const elms = rootNode.querySelectorAll('*');
    state.rootElms[rootId] = elms;
    const hasPhantoms =
      state.reusedTree ||
      elms.length !== state.rootLists[rootId].length ||
      !selectorData._elmToIdx.has(elms[0]) ||
      selectorData._elmToIdx.has(rootNode);
    state.hasPhantoms ||= hasPhantoms;
    for (let i = 0; hasPhantoms && i < elms.length; i++) {
      const elm = elms[i];
      if (selectorData._elmToIdx.has(elm)) {
        continue;
      }
      const nodeIdx = selectorData._nodeRecords.length;
      const parentIdx = phantomParentIdx(elm, rootNode, state);
      selectorData._elmToIdx.set(elm, nodeIdx);
      selectorData._nodeRecords.push(
        indexElement(
          elm,
          callNative(elm, 'getAttributeNames'),
          nodeIdx,
          { parentIdx, rootId, countFeatures: false },
          state
        )
      );
    }
  }
}

/**
 * A phantom's parent nodeIdx. Document order means the DOM parent is
 * already recorded — real, or phantom from earlier in the same pass.
 * The exception is the top of a shadow tree, where the DOM parent is
 * the `ShadowRoot` itself and so has no record; graft onto the host
 * instead, matching how the flat-tree walk splices shadow content in.
 *
 * @param {Element}             elm
 * @param {Document|ShadowRoot} rootNode
 * @param {IndexState}          state
 * @returns {Number}
 */
function phantomParentIdx(elm, rootNode, state) {
  const { selectorData } = state;
  const domParent = getRelative(elm, 'parentNode');
  if (!domParent) {
    return -1;
  }
  const parentIdx = selectorData._elmToIdx.get(domParent);
  if (parentIdx !== undefined) {
    return parentIdx;
  }
  if (domParent === rootNode && getNodeType(rootNode) === 11 && rootNode.host) {
    const hostIdx = selectorData._elmToIdx.get(rootNode.host);
    if (hostIdx !== undefined) {
      return hostIdx;
    }
  }
  return -1;
}

/**
 * Re-resolve records left with `parentIdx: -1` by the flat-tree walk.
 * Their DOM parent — a `<slot>`, typically — wasn't in `_elmToIdx` at
 * the time; the phantom pass has since added it, so the lookup can
 * now succeed and repair the chain.
 *
 * Must run before `buildIndexes`, which snapshots `parentIdx` into the
 * flat `_parentOf` array.
 *
 * @param {IndexState} state
 */
function repairMissingParents(state) {
  const { selectorData } = state;
  const nodeRecords = selectorData._nodeRecords;
  for (let i = 0; i < nodeRecords.length; i++) {
    const record = nodeRecords[i];
    if (record.parentIdx !== -1) {
      continue;
    }
    const domParent = getRelative(record.elm, 'parentNode');
    if (!domParent) {
      continue;
    }
    const parentIdx = selectorData._elmToIdx.get(domParent);
    if (parentIdx !== undefined) {
      record.parentIdx = parentIdx;
    }
  }
}

function recordPositions({ selectorData, rootElms, hasPhantoms }) {
  const { _nodeRecords: nodeRecords, _elmToIdx: elmToIdx } = selectorData;
  const childCounts = new Int32Array(nodeRecords.length + 1);
  if (rootElms.length === 1 && !hasPhantoms) {
    for (let i = 0; i < nodeRecords.length; i++) {
      nodeRecords[i].nthChild = ++childCounts[nodeRecords[i].parentIdx + 1];
    }
    return;
  }
  rootElms.forEach((elms, rootId) => {
    let rootChildCount = 0;
    for (let i = 0; i < elms.length; i++) {
      const nodeRecord = nodeRecords[elmToIdx.get(elms[i])];
      const { parentIdx } = nodeRecord;
      nodeRecord.nthChild =
        nodeRecords[parentIdx]?.rootId === rootId
          ? ++childCounts[parentIdx]
          : ++rootChildCount;
    }
  });
}

/**
 * Convert the walk's list accumulators into the tables `generate.js`
 * and `bit-index.js` actually read. Safe to call only once the
 * flat-tree walk and the phantom pass have both finished — bitmap
 * width depends on the final node count.
 *
 * @param {IndexState} state
 */
function buildIndexes(state) {
  const { selectorData, tagGroups, classGroups, attrNames, rootLists } = state;
  const attrGroups = [...attrNames.values()].flatMap(({ groups }) => [
    ...groups.values()
  ]);
  const nodeCount = selectorData._nodeRecords.length;
  const wordCount = Math.max(1, Math.ceil(nodeCount / 32));
  selectorData._wordCount = wordCount;
  for (const [nodeName, { count }] of tagGroups) {
    if (count) {
      selectorData.tags[nodeName] = count;
    }
  }
  selectorData._tagBits = lazyBitmaps(
    collectGroups([...tagGroups.values()], {}),
    wordCount
  );
  selectorData._classBits = lazyBitmaps(
    collectGroups([...classGroups.values()], selectorData.classes),
    wordCount
  );
  selectorData._attrBits = lazyBitmaps(
    collectGroups(attrGroups, selectorData.attributes),
    wordCount
  );

  selectorData._rootBits = [];
  for (let rootId = 0; rootId < rootLists.length; rootId++) {
    selectorData._rootBits[rootId] = listToBits(
      rootLists[rootId] || [],
      wordCount
    );
  }

  Object.assign(selectorData, relationArrays(selectorData._nodeRecords));
  if (rootLists.length === 1 && !state.hasPhantoms) {
    selectorData._sourceLengths = addUpSourceLengths(selectorData);
  }
  pruneDuplicateIds(selectorData);
}

function collectGroups(groups, counts) {
  const groupsByKey = new Map();
  for (const group of groups) {
    for (const key of group.keys) {
      if (group.count) {
        counts[key] = (counts[key] || 0) + group.count;
      }
      pushToList(groupsByKey, key, group);
    }
  }
  return groupsByKey;
}

/**
 * Turn a `key -> ValueGroup[]` map into a `key -> bitmap` lookup function. Most
 * keys are never looked up, so bitmaps are only built when they are.
 *
 * @param {Map<String, ValueGroup[]>} groupsByKey
 * @param {Number}                    wordCount
 * @returns {function(String): Uint32Array|undefined}
 */
function lazyBitmaps(groupsByKey, wordCount) {
  return memoize(key => {
    const nodeIdxs = groupsByKey.get(key)?.flatMap(group => group.nodeIdxs);
    return nodeIdxs && listToBits(nodeIdxs, wordCount);
  });
}
