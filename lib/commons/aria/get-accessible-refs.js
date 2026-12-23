import getRootNode from '../dom/get-root-node';
import cache from '../../core/base/cache';
import { querySelectorAll, tokenList } from '../../core/utils';
import standards from '../../standards';
import { sanitize } from '../text/';
import {
  callNative,
  getNodeName,
  getNodeType,
  getRelative
} from '../../core/utils/native-props';

const idRefsRegex = /^idrefs?$/;

/**
 * Cache all ID references of a node and its children
 */
function cacheIdRefs(node, idRefs, refAttrs) {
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
      const attrValue = sanitize(callNative(node, 'getAttribute', attr) || '');
      if (!attrValue) {
        continue;
      }

      for (const token of tokenList(attrValue)) {
        if (!idRefs.has(token)) {
          idRefs.set(token, [node]);
        } else {
          idRefs.get(token).push(node);
        }
      }
    }
  }

  const childNodes = getRelative(node, 'childNodes');
  for (let i = 0; i < childNodes.length; i++) {
    if (getNodeType(childNodes[i]) === 1) {
      cacheIdRefs(childNodes[i], idRefs, refAttrs);
    }
  }
}

/**
 * Return all DOM nodes that use the nodes ID in the accessibility tree.
 * @param {Element} node
 * @returns {Element[]}
 */
export function getIdRefs(node) {
  let root = getRootNode(node);
  root = root.documentElement || root; // account for shadow roots

  const idRefsByRoot = cache.get('idRefsByRoot', () => new Map());

  let idRefs = idRefsByRoot.get(root);
  if (!idRefs) {
    idRefs = new Map();
    idRefsByRoot.set(root, idRefs);
    cacheIdRefs(root, idRefs, getRefAttrs());
  }

  return idRefs.get(node.id) ?? [];
}

function getRefAttrs() {
  return Object.keys(standards.ariaAttrs).filter(attr =>
    idRefsRegex.test(standards.ariaAttrs[attr].type)
  );
}

/**
 * Get the elements an ARIA idref(s) property or ElementInternals key is set
 * to. An idref(s) property that was set to elements has an empty attribute.
 */
function getElementRefs(vNode, attr) {
  const { prop } = standards.ariaAttrs[attr] ?? {};
  const attrValue = vNode.attr(attr);
  if (!prop || attrValue) {
    return [];
  }
  const source = attrValue === null ? vNode.elementInternals : vNode.actualNode;
  return [].concat(source?.[prop] ?? []);
}

/**
 * Get a map of elements to the DOM nodes that reference them without an ID
 */
function getElementRefMap(attr) {
  const elementRefsByAttr = cache.get('elementRefsByAttr', () => new Map());
  let elementRefs = elementRefsByAttr.get(attr);
  if (!elementRefs) {
    elementRefs = new Map();
    elementRefsByAttr.set(attr, elementRefs);
    for (const vNode of querySelectorAll(axe._tree, '*')) {
      for (const target of getElementRefs(vNode, attr)) {
        elementRefs.set(target, [
          ...(elementRefs.get(target) ?? []),
          vNode.actualNode
        ]);
      }
    }
  }
  return elementRefs;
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
  let refs = id ? getIdRefs(node) : [];
  if (attr) {
    refs = refs.filter(ref =>
      tokenList(callNative(ref, 'getAttribute', attr) || '').includes(id)
    );
  }
  if (!axe._tree) {
    return refs;
  }

  const elementRefs = (attr ? [attr] : getRefAttrs()).flatMap(
    refAttr => getElementRefMap(refAttr).get(node) ?? []
  );
  return elementRefs.length ? [...new Set([...refs, ...elementRefs])] : refs;
}

export default getAccessibleRefs;
