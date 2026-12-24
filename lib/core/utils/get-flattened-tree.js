import isShadowRoot from './is-shadow-root';
import VirtualNode from '../base/virtual-node/virtual-node';
import cache from '../base/cache';
import { cacheNodeSelectors } from './selector-cache';
import { getNodeName, getNodeType, getNativeProp } from './native-props';

/**
 * This implements the flatten-tree algorithm specified:
 * Originally here https://drafts.csswg.org/css-scoping/#flat-tree
 * Hopefully soon published here: https://www.w3.org/TR/css-scoping-1/#flat-tree
 *
 * Some notable information:
 ******* NOTE: as of Chrome 59, this is broken in Chrome so that tests fail completely
 ******* removed functionality for now
 * 1. <slot> elements do not have boxes by default (i.e. they do not get rendered and
 *    their CSS properties are ignored)
 * 2. <slot> elements can be made to have a box by overriding the display property
 *    which is 'contents' by default
 * 3. Even boxed <slot> elements do not show up in the accessibility tree until
 *    they have a tabindex applied to them OR they have a role applied to them AND
 *    they have a box (this is observed behavior in Safari on OS X, I cannot find
 *    the spec for this)
 */

let hasShadowRoot;

/**
 * Recursvely returns an array of the virtual DOM nodes at this level
 * excluding comment nodes and the shadow DOM nodes <content> and <slot>
 *
 * @param {Node} [node=document.documentElement] optional node. NOTE: passing in anything other than body or the documentElement may result in incomplete results.
 * @param {String} [shadowId] optional ID of the shadow DOM that is the closest shadow
 *                           ancestor of the node
 */
export default function getFlattenedTree(
  node = document.documentElement,
  shadowId
) {
  hasShadowRoot = false;
  const selectorMap = {};
  cache.set('nodeMap', new Map());
  cache.set('selectorMap', selectorMap);
  cache.set('gridCreated', false);

  // specifically pass `null` to the parent to designate the top
  // node of the tree. if parent === undefined then we know
  // we are in a disconnected tree
  const tree = [];
  flattenTree(node, shadowId, null, tree);
  tree[0]._selectorMap = selectorMap;

  // allow rules and checks to know if there is a shadow root attached
  // to the current tree
  tree[0]._hasShadowRoot = hasShadowRoot;
  cache.set('hasShadowRoot', hasShadowRoot);

  return tree;
}

/**
 * Create a virtual node and add it to the list of siblings
 * @param {Node} node the current node
 * @param {VirtualNode} parent the parent VirtualNode
 * @param {String} shadowId, optional ID of the shadow DOM that is the closest shadow ancestor of the node
 * @param {VirtualNode[]} siblings list to add the virtual node to
 * @param {String} nodeName the node name of the node
 * @return {VirtualNode}
 */
function addNode(node, parent, shadowId, siblings, nodeName) {
  try {
    const vNode = new VirtualNode(node, parent, shadowId, nodeName);
    cacheNodeSelectors(vNode, cache.get('selectorMap'));
    siblings.push(vNode);

    return vNode;
  } catch (cause) {
    throw treeError(node, cause);
  }
}

function hasReadableShadowRoot(node) {
  try {
    return isShadowRoot(node);
  } catch (cause) {
    throw treeError(node, cause);
  }
}

function treeError(node, cause) {
  const error = new Error(
    `Could not read <${getNodeName(node).toLowerCase()}> while building the virtual tree: ${cause?.message ?? cause}`,
    { cause }
  );
  error.name = cause?.name ?? error.name;
  return error;
}

/**
 * Add the virtual nodes of a list of nodes to the list of siblings
 * @param {Node[]} childNodes the children of the parent
 * @param {String} shadowId, optional ID of the shadow DOM that is the closest shadow ancestor of the node
 * @param {VirtualNode} parent the parent VirtualNode
 * @param {VirtualNode[]} siblings list to add the virtual nodes to
 */
function addNodes(childNodes, shadowId, parent, siblings) {
  for (let i = 0; i < childNodes.length; i++) {
    flattenTree(childNodes[i], shadowId, parent, siblings);
  }
}

/**
 * Recursively adds the virtual DOM nodes at this level to the list of siblings
 * excluding comment nodes and the shadow DOM nodes <content> and <slot>
 *
 * @param {Node} node the current node
 * @param {String} shadowId, optional ID of the shadow DOM that is the closest shadow ancestor of the node
 * @param {VirtualNode} parent the parent VirtualNode
 * @param {VirtualNode[]} siblings list to add the virtual nodes to
 * @return {Node|null} the next sibling of the node
 */
function flattenTree(node, shadowId, parent, siblings) {
  if (node.nodeType === 3) {
    addNode(node, parent, undefined, siblings, '#text');
    return node.nextSibling;
  }
  if (node.documentElement) {
    // document
    node = node.documentElement;
  }
  const originalName = getNodeName(node);
  const nodeName = originalName.toLowerCase();

  if (hasReadableShadowRoot(node)) {
    hasShadowRoot = true;

    const vNode = addNode(node, parent, shadowId, siblings, originalName);
    const childShadowId = 'a' + Math.random().toString().substring(2);
    const childNodes = Array.from(node.shadowRoot.childNodes);
    addNodes(childNodes, childShadowId, vNode, vNode.children);
  } else if (
    nodeName === 'content' &&
    typeof node.getDistributedNodes === 'function'
  ) {
    const childNodes = Array.from(node.getDistributedNodes());
    addNodes(childNodes, shadowId, parent, siblings);
  } else if (nodeName === 'slot' && typeof node.assignedNodes === 'function') {
    const assignedNodes = node.assignedNodes();
    const childNodes = assignedNodes.length ? assignedNodes : node.childNodes;
    addNodes(Array.from(childNodes), shadowId, parent, siblings);
  } else if (getNodeType(node) === document.ELEMENT_NODE) {
    const vNode = addNode(node, parent, shadowId, siblings, originalName);
    let child =
      nodeName === 'form' ? getNativeProp(node, 'firstChild') : node.firstChild;
    while (child) {
      child = flattenTree(child, shadowId, vNode, vNode.children);
    }
  }
  return nodeName === 'form'
    ? getNativeProp(node, 'nextSibling')
    : node.nextSibling;
}
