import getScrollOffset from './get-scroll-offset';
import getReachableRect from './get-scroll-region';
import getViewportSize from './get-viewport-size';
import getBounds from '../math/get-bounds';
import cache from '../../core/base/cache';
import { memoizeDuringRun, nodeLookup } from '../../core/utils';
import { isFixedPositionToViewport } from './is-fixed-position';
import { callNative } from '../../core/utils/native-props';

const getPageScroll = memoizeDuringRun(function getPageScrollMemoized() {
  return getScrollOffset(document);
});
const getWindowSize = memoizeDuringRun(function getWindowSizeMemoized() {
  return getViewportSize(window);
});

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

  const isFixedToViewport = isFixedPositionToViewport(vNode ?? domNode);
  const rect =
    vNode && cache.get('isRunning')
      ? getBounds(vNode)
      : callNative(domNode, 'getBoundingClientRect');
  const coords = isFixedToViewport ? rect : toPageCoordinates(rect);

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

  const reachableRect = vNode && getReachableRect(vNode, rect);
  if (!reachableRect) {
    return true;
  }

  return isOutsideViewport(
    isFixedToViewport ? reachableRect : toPageCoordinates(reachableRect),
    isFixedToViewport
  );
}

export default isOffscreen;

function toPageCoordinates({ left, top, right, bottom }) {
  const scroll = getPageScroll();
  return {
    left: left + scroll.left,
    top: top + scroll.top,
    right: right + scroll.left,
    bottom: bottom + scroll.top
  };
}

function isOutsideViewport(coords, isFixedToViewport) {
  if (coords.bottom <= 0) {
    return true;
  }

  const viewportSize = getWindowSize();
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
