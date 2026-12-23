import { callNative } from './native-props';

/**
 * Return the document or document fragment (shadow DOM)
 * @method getRootNode
 * @memberof axe.utils
 * @param {Element} node
 * @returns {DocumentFragment|Document}
 */
function getRootNode(node) {
  let doc = (node.getRootNode && callNative(node, 'getRootNode')) || document; // this is for backwards compatibility
  if (doc === node || doc.nodeType === 1) {
    // disconnected node
    doc = document;
  }
  return doc;
}

export default getRootNode;
