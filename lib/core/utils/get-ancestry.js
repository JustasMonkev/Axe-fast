import escapeSelector from './escape-selector';
import getShadowSelector from './get-shadow-selector';
import { getNodeName, getRelative } from './native-props';

function generateAncestry(node, options) {
  const ancestries = options?.ancestries;
  let ancestry = ancestries?.get(node);
  if (ancestry === undefined) {
    ancestry = createAncestry(node, options);
    ancestries?.set(node, ancestry);
  }
  return ancestry;
}

function createAncestry(node, options) {
  const nodeName = escapeSelector(getNodeName(node).toLowerCase());
  const parentElement = getRelative(node, 'parentElement');
  const parentNode = getRelative(node, 'parentNode');
  const children = parentNode && getRelative(parentNode, 'children');

  let nthChild = '';
  if (nodeName !== 'head' && nodeName !== 'body' && children?.length > 1) {
    nthChild = `:nth-child(${getPosition(children, node, options)})`;
  }

  if (!parentElement) {
    return nodeName + nthChild;
  }

  const parentAncestry = generateAncestry(parentElement, options);
  return parentAncestry + ' > ' + nodeName + nthChild;
}

function getPosition(children, node, options) {
  const { _nodeRecords, _elmToIdx } = options?.selectorData ?? {};
  const position = _nodeRecords?.[_elmToIdx.get(node)]?.nthChild;
  return children[position - 1] === node
    ? position
    : Array.prototype.indexOf.call(children, node) + 1;
}

/**
 * Gets a unique CSS selector
 * @param {HTMLElement} node The element to get the selector for
 * @param {Object} [options]
 * @param {Map<Element, String>} [options.ancestries] Selectors that are already known
 * @param {Object} [options.selectorData] Has the positions of the elements
 * @returns {String|Array<String>} Unique CSS selector for the node
 */
export default function getAncestry(elm, options) {
  return getShadowSelector(generateAncestry, elm, options);
}
