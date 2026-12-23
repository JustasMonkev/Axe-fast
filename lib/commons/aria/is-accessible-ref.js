import { getIdRefs } from './get-accessible-refs';

/**
 * Check that the ID of a DOM node is a reference in the accessibility tree
 * @param {Element} node
 * @returns {Boolean}
 */
function isAccessibleRef(node) {
  return !!getIdRefs(node.actualNode || node).length;
}

export default isAccessibleRef;
