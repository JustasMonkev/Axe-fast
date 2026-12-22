import memoize from '../../core/utils/memoize';
import { getPositioningParent } from './create-grid';

/**
 * Get all ancestor nodes (including the passed in node) that have overflow:hidden
 * and clip the node, so ancestors its positioning breaks out of are left out
 * @method getOverflowHiddenAncestors
 * @memberof axe.commons.dom
 * @param {VirtualNode} vNode
 * @returns {VirtualNode[]}
 */
const getOverflowHiddenAncestors = memoize(
  function getOverflowHiddenAncestorsMemoized(vNode) {
    const ancestors = [];

    if (!vNode) {
      return ancestors;
    }

    const overflow = vNode.getComputedStylePropertyValue('overflow');

    if (overflow === 'hidden' && !isViewportOverflow(vNode.actualNode)) {
      ancestors.push(vNode);
    }

    return ancestors.concat(
      getOverflowHiddenAncestors(getPositioningParent(vNode))
    );
  },
  { primitive: true }
);

export default getOverflowHiddenAncestors;

/**
 * Determine if the overflow of an element applies to the viewport instead of the element
 * @see https://www.w3.org/TR/css-overflow-3/#overflow-propagation
 * @see https://www.w3.org/TR/css-contain-2/#contain-property
 * @param {Element} [elm]
 * @return {Boolean}
 */
function isViewportOverflow(elm) {
  if (!elm) {
    return false;
  }

  const { documentElement, body } = elm.ownerDocument;
  if (elm !== body) {
    return elm === documentElement;
  }

  const rootStyle = window.getComputedStyle(documentElement);
  return (
    rootStyle.overflow === 'visible' &&
    rootStyle.contain === 'none' &&
    window.getComputedStyle(body).contain === 'none'
  );
}
