import cache from '../../core/base/cache';
import { nodeLookup } from '../../core/utils';
import { callNative, getRelative } from '../../core/utils/native-props';

/**
 * Checks whether a parent element visually overlaps a rectangle, either directly or via scrolling.
 * @method visuallyOverlaps
 * @memberof axe.commons.dom
 * @instance
 * @param {DOMRect} rect
 * @param {Element} parent
 * @return {boolean} True if rect is visually contained within parent
 */
function visuallyOverlaps(rect, parent) {
  const parentRect =
    (cache.get('isRunning') && nodeLookup(parent).vNode?.boundingClientRect) ||
    callNative(parent, 'getBoundingClientRect');
  if (
    rect.left <= parentRect.right &&
    rect.top <= parentRect.bottom &&
    rect.right >= parentRect.left &&
    rect.bottom >= parentRect.top
  ) {
    return true;
  }

  const parentScrollTop = parentRect.top - getRelative(parent, 'scrollTop');
  const parentScrollLeft = parentRect.left - getRelative(parent, 'scrollLeft');
  const parentScrollArea = {
    top: parentScrollTop,
    bottom: parentScrollTop + getRelative(parent, 'scrollHeight'),
    left: parentScrollLeft,
    right: parentScrollLeft + getRelative(parent, 'scrollWidth')
  };

  //In theory, we should just be able to look at the scroll area as a superset of the parentRect,
  //but that's not true in Firefox
  if (
    (rect.left > parentScrollArea.right && rect.left > parentRect.right) ||
    (rect.top > parentScrollArea.bottom && rect.top > parentRect.bottom) ||
    (rect.right < parentScrollArea.left && rect.right < parentRect.left) ||
    (rect.bottom < parentScrollArea.top && rect.bottom < parentRect.top)
  ) {
    return false;
  }

  const style = window.getComputedStyle(parent);

  const isRight = rect.left > parentRect.right;
  const isBelow = rect.top > parentRect.bottom;

  if (isRight || isBelow) {
    return (
      ((!isRight || ['scroll', 'auto'].includes(style.overflowX)) &&
        (!isBelow || ['scroll', 'auto'].includes(style.overflowY))) ||
      parent instanceof window.HTMLBodyElement ||
      parent instanceof window.HTMLHtmlElement
    );
  }

  return true;
}

export default visuallyOverlaps;
