import escapeSelector from './escape-selector';
import getShadowSelector from './get-shadow-selector';
import { getNodeName, getRelative } from './native-props';

function generateAncestry(node) {
  const nodeName = escapeSelector(getNodeName(node).toLowerCase());
  const parentElement = getRelative(node, 'parentElement');
  const parentNode = getRelative(node, 'parentNode');
  const children = parentNode && getRelative(parentNode, 'children');

  let nthChild = '';
  if (nodeName !== 'head' && nodeName !== 'body' && children?.length > 1) {
    const index = Array.prototype.indexOf.call(children, node) + 1;
    nthChild = `:nth-child(${index})`;
  }

  if (!parentElement) {
    return nodeName + nthChild;
  }

  return generateAncestry(parentElement) + ' > ' + nodeName + nthChild;
}

/**
 * Gets a unique CSS selector
 * @param {HTMLElement} node The element to get the selector for
 * @param {Object} optional options
 * @returns {String|Array<String>} Unique CSS selector for the node
 */
export default function getAncestry(elm, options) {
  return getShadowSelector(generateAncestry, elm, options);
}
