import memoize from '../../core/utils/memoize';
import { getNodeFromTree } from '../../core/utils';
import { getPositioningParent } from './create-grid';
import { getRelative } from '../../core/utils/native-props';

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

    if (overflow === 'hidden' && !isInlineBox(vNode)) {
      ancestors.push(vNode);
    }

    return ancestors.concat(
      getOverflowHiddenAncestors(getClippingParent(vNode))
    );
  },
  { primitive: true }
);

export default getOverflowHiddenAncestors;

export function isInlineBox(vNode) {
  return (
    vNode.actualNode.namespaceURI === 'http://www.w3.org/1999/xhtml' &&
    vNode.getComputedStylePropertyValue('display') === 'inline'
  );
}

/**
 * Get the next node that can clip a node. The viewport clips everything, so no node breaks out of
 * body if the overflow of body applies to the viewport.
 */
export function getClippingParent(vNode) {
  const parent = getPositioningParent(vNode);
  const { body, documentElement } = document;
  return parent?.actualNode === documentElement &&
    vNode.actualNode !== body &&
    isViewportOverflow(body)
    ? (getNodeFromTree(body) ?? parent)
    : parent;
}

/**
 * Determine if the overflow of an element applies to the viewport instead of the element
 * @see https://www.w3.org/TR/css-overflow-3/#overflow-propagation
 * @see https://www.w3.org/TR/css-contain-2/#contain-property
 * @param {Element} [elm]
 * @return {Boolean}
 */
export function isViewportOverflow(elm) {
  if (!elm) {
    return false;
  }

  const { documentElement, body } = getRelative(elm, 'ownerDocument');
  if (elm !== body) {
    return elm === documentElement;
  }

  const rootStyle = window.getComputedStyle(documentElement);
  return (
    rootStyle.overflow === 'visible' &&
    !isContained(rootStyle) &&
    !isContained(window.getComputedStyle(body))
  );
}

function isContained({ contain, containerType, contentVisibility }) {
  return (
    contain !== 'none' ||
    (containerType || 'normal') !== 'normal' ||
    (contentVisibility || 'visible') !== 'visible'
  );
}
