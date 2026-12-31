import getRootNode from '../dom/get-root-node';
import idrefTokens from '../dom/idref-tokens';
import cache from '../../core/base/cache';
import {
  escapeSelector,
  getNodeFromTree,
  querySelectorAll,
  tokenList
} from '../../core/utils';
import standards from '../../standards';
import { sanitize } from '../text/';
import { callNative, getNodeName } from '../../core/utils/native-props';

const idRefsRegex = /^idrefs?$/;
const descriptions = ['aria-describedby', 'aria-errormessage'];

/**
 * Cache all ID references of a node and its children
 */
function cacheIdRefs(root, idRefs, refAttrs, tokenize) {
  const selector = ['for', ...refAttrs]
    .map(attr => `[${escapeSelector(attr)}]`)
    .join(',');
  cacheNodeIdRefs(root, idRefs, refAttrs, tokenize);
  const nodes = callNative(root, 'querySelectorAll', selector);
  for (let i = 0; i < nodes.length; i++) {
    cacheNodeIdRefs(nodes[i], idRefs, refAttrs, tokenize);
  }
}

function cacheNodeIdRefs(node, idRefs, refAttrs, tokenize) {
  if (node.hasAttribute) {
    if (
      getNodeName(node).toUpperCase() === 'LABEL' &&
      node.hasAttribute('for')
    ) {
      const id = node.getAttribute('for');
      if (!idRefs.has(id)) {
        idRefs.set(id, [node]);
      } else {
        idRefs.get(id).push(node);
      }
    }

    for (let i = 0; i < refAttrs.length; ++i) {
      const attr = refAttrs[i];
      for (const token of tokenize(node, attr)) {
        if (!idRefs.has(token)) {
          idRefs.set(token, [node]);
        } else {
          idRefs.get(token).push(node);
        }
      }
    }
  }
}

/**
 * Return all DOM nodes that use the nodes ID in the accessibility tree.
 * @param {Element} node
 * @returns {Element[]}
 */
export function getIdRefs(node, forDescription = false) {
  let root = getRootNode(node);
  root = root.documentElement || root; // account for shadow roots

  const key = forDescription ? 'descriptionRefsByRoot' : 'idRefsByRoot';
  const idRefsByRoot = cache.get(key, () => new Map());

  let idRefs = idRefsByRoot.get(root);
  if (!idRefs) {
    idRefs = new Map();
    idRefsByRoot.set(root, idRefs);
    cacheIdRefs(
      root,
      idRefs,
      forDescription ? descriptions : getRefAttrs(),
      forDescription ? getIdTokens : getUnfilteredTokens
    );
  }

  return idRefs.get(node.id) ?? [];
}

function getUnfilteredTokens(node, attr) {
  const value = sanitize(callNative(node, 'getAttribute', attr) || '');
  return value ? tokenList(value) : [];
}

function getIdTokens(node, attr) {
  return idrefTokens(callNative(node, 'getAttribute', attr)) ?? [];
}

function getRefsWithAttr(refs, id, attr) {
  const findRefs = () =>
    refs.filter(ref => {
      const ids = descriptions.includes(attr)
        ? getIdTokens(ref, attr)
        : tokenList(callNative(ref, 'getAttribute', attr) || '');
      return ids.includes(id);
    });
  if (!cache.get('isRunning')) {
    return findRefs();
  }
  const refsByList = cache.get('refsWithAttr', () => new Map());
  let refsByAttr = refsByList.get(refs);
  if (!refsByAttr) {
    refsByAttr = {};
    refsByList.set(refs, refsByAttr);
  }
  return [...(refsByAttr[attr] ??= findRefs())];
}

function getRefAttrs() {
  return Object.keys(standards.ariaAttrs).filter(attr =>
    idRefsRegex.test(standards.ariaAttrs[attr].type)
  );
}

function getElementRefs(vNode, attr) {
  const { prop } = standards.ariaAttrs[attr] ?? {};
  const attrValue = vNode.attr(attr);
  if (!prop || attrValue) {
    return [];
  }
  const source = attrValue === null ? vNode.elementInternals : vNode.actualNode;
  return [].concat(source?.[prop] ?? []);
}

function getReflectingNodes(attr) {
  const { roots, internalsNodes } = cache.get(
    'reflectionSources',
    getReflectionSources
  );
  const nodes = roots
    .flatMap(root => [...root.querySelectorAll(`[${escapeSelector(attr)}=""]`)])
    .map(node => getNodeFromTree(node))
    .filter(isInFlatTree);
  return [...new Set([...nodes, ...internalsNodes])].sort(
    (a, b) => a.nodeIndex - b.nodeIndex
  );
}

function isInFlatTree(vNode) {
  return !!vNode && (vNode.parent?.children ?? axe._tree).includes(vNode);
}

function getReflectionSources() {
  const roots = [];
  const internalsNodes = [];
  for (const vNode of querySelectorAll(axe._tree, '*')) {
    const { actualNode, elementInternals } = vNode;
    if (!actualNode) {
      continue;
    }
    if (!roots.length) {
      roots.push(getRootNode(actualNode));
    }
    if (axe._tree[0]._hasShadowRoot && actualNode.shadowRoot) {
      roots.push(actualNode.shadowRoot);
    }
    if (elementInternals) {
      internalsNodes.push(vNode);
    }
  }
  return { roots, internalsNodes };
}

function getElementRefMap(attr) {
  const elementRefsByAttr = cache.get('elementRefsByAttr', () => new Map());
  let elementRefs = elementRefsByAttr.get(attr);
  if (!elementRefs) {
    elementRefs = new Map();
    elementRefsByAttr.set(attr, elementRefs);
    for (const vNode of getReflectingNodes(attr)) {
      for (const target of getElementRefs(vNode, attr)) {
        if (!elementRefs.has(target)) {
          elementRefs.set(target, [vNode.actualNode]);
        } else {
          elementRefs.get(target).push(vNode.actualNode);
        }
      }
    }
  }
  return elementRefs;
}

function getElementRefMaps() {
  return getRefAttrs()
    .map(getElementRefMap)
    .filter(({ size }) => size);
}

/**
 * Return all DOM nodes that reference the node in the accessibility tree, by its ID,
 * by an ARIA element reflection property, or by ElementInternals.
 * @param {Element|VirtualNode} node
 * @param {Object} [options]
 * @param {String} [options.attr] Only return nodes that reference the node with this ARIA attribute
 * @returns {Element[]}
 */
function getAccessibleRefs(node, { attr } = {}) {
  node = node.actualNode || node;
  const { id } = node;
  let refs = id ? getIdRefs(node, descriptions.includes(attr)) : [];
  if (attr && refs.length) {
    refs = getRefsWithAttr(refs, id, attr);
  }
  if (!axe._tree) {
    return refs;
  }

  const elementRefs = attr
    ? getElementRefMap(attr).get(node)
    : cache
        .get('elementRefMaps', getElementRefMaps)
        .flatMap(refMap => refMap.get(node) ?? []);
  return elementRefs?.length ? [...new Set([...refs, ...elementRefs])] : refs;
}

export default getAccessibleRefs;
