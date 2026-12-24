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
    if (!vNode) {
      return [];
    }

    const ancestors = getOverflowHiddenAncestors(getClippingParent(vNode));
    const overflow = vNode.getComputedStylePropertyValue('overflow');

    return overflow === 'hidden' && !isInlineBox(vNode)
      ? [vNode, ...ancestors]
      : ancestors;
  },
  { primitive: true }
);

export default getOverflowHiddenAncestors;

export function isInlineBox(vNode) {
  return (
    vNode.actualNode.namespaceURI === 'http://www.w3.org/1999/xhtml' &&
    vNode.getComputedStylePropertyValue('display') === 'inline' &&
    !['button', 'fieldset'].includes(vNode.actualNode.localName)
  );
}

export function getClippingParent(vNode) {
  const parent = getPositioningParent(vNode);
  if (parent?.parent || parent?.actualNode !== document.documentElement) {
    return parent;
  }
  const { body } = document;
  return vNode.actualNode !== body && isViewportOverflow(body)
    ? (getNodeFromTree(body) ?? parent)
    : parent;
}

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
