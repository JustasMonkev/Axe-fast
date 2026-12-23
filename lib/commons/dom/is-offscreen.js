import getElementCoordinates from './get-element-coordinates';
import getScrollOffset from './get-scroll-offset';
import getReachableRect from './get-scroll-region';
import getViewportSize from './get-viewport-size';
import { nodeLookup } from '../../core/utils';
import { isFixedPositionToViewport } from './is-fixed-position';
import { callNative } from '../../core/utils/native-props';

function getDocumentDirection() {
  return window
    .getComputedStyle(document.body || document.documentElement)
    .getPropertyValue('direction');
}

/**
 * Determines if element is off screen
 * @method isOffscreen
 * @memberof axe.commons.dom
 * @instance
 * @param  {Element} element
 * @param {Object} [options]
 * @param {Boolean} [options.isAncestor] If this function is being called on an ancestor of the target node
 * @return {Boolean|undefined}
 */
function isOffscreen(element, { isAncestor } = {}) {
  if (isAncestor) {
    return false;
  }

  const { vNode, domNode } = nodeLookup(element);
  if (!domNode) {
    return undefined;
  }

  const isFixedToViewport = isFixedPositionToViewport(domNode);
  const coords = isFixedToViewport
    ? callNative(domNode, 'getBoundingClientRect')
    : getElementCoordinates(domNode);

  // Consider 0 height/ width elements at origin visible
  if (coords.top === 0 && coords.bottom === 0) {
    return false;
  }
  if (coords.left === 0 && coords.right === 0) {
    return false;
  }

  if (!isOutsideViewport(coords, isFixedToViewport)) {
    return false;
  }

  const rect =
    vNode &&
    getReachableRect(vNode, callNative(domNode, 'getBoundingClientRect'));
  if (!rect) {
    return true;
  }

  const scrollOffset = isFixedToViewport
    ? { left: 0, top: 0 }
    : getScrollOffset(document);
  return isOutsideViewport(
    {
      left: rect.left + scrollOffset.left,
      right: rect.right + scrollOffset.left,
      top: rect.top + scrollOffset.top,
      bottom: rect.bottom + scrollOffset.top
    },
    isFixedToViewport
  );
}

export default isOffscreen;

function isOutsideViewport(coords, isFixedToViewport) {
  if (coords.bottom <= 0) {
    return true;
  }

  const viewportSize = getViewportSize(window);
  if (isFixedToViewport && coords.top >= viewportSize.height) {
    return true; // Positioned below the viewport
  }

  if (
    coords.left >= viewportSize.width &&
    coords.left >= document.documentElement.scrollWidth &&
    (isFixedToViewport || getDocumentDirection() === 'rtl')
  ) {
    return true; // Positioned right of the viewport, preventing right scrolling
  }

  if (
    coords.right <= 0 &&
    (isFixedToViewport || getDocumentDirection() === 'ltr')
  ) {
    return true; // Positioned left of the viewport, preventing left scrolling
  }

  return false;
}
