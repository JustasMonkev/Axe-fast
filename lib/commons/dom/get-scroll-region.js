import memoize from '../../core/utils/memoize';
import { getScroll } from '../../core/utils';
import { getPositioningParent } from './create-grid';
import getOverflowHiddenAncestors from './get-overflow-hidden-ancestors';
import { getBoundingRect, rectsOverlap } from '../math';

/**
 * Get the nearest scroll region that moves a node, if it can scroll the rect into view
 * @method getScrollRegion
 * @memberof axe.commons.dom
 * @param {VirtualNode} vNode
 * @param {DOMRect} rect
 * @return {VirtualNode|undefined}
 */
export default function getScrollRegion(vNode, rect) {
  const region = getNearestScrollRegion(vNode);
  return region && canScrollIntoView(region.actualNode, rect)
    ? region
    : undefined;
}

/**
 * Get the rect that an overflow:hidden ancestor clips a node to. It is larger than the ancestor
 * if a scroll region in between can bring more content into view.
 * @param {VirtualNode} vNode
 * @param {VirtualNode} ancestor One of the overflow hidden ancestors of vNode
 * @return {DOMRect}
 */
export function getClipRect(vNode, ancestor) {
  const region = getNearestScrollRegion(vNode);
  return region
    ? getScrolledClipRect(region, ancestor)
    : ancestor.boundingClientRect;
}

const getScrolledClipRect = memoize(
  function getScrolledClipRectMemoized(region, ancestor) {
    if (
      region === ancestor ||
      !getOverflowHiddenAncestors(region).includes(ancestor)
    ) {
      return ancestor.boundingClientRect;
    }

    const clipRect = getClipRect(region, ancestor);
    if (!rectsOverlap(region.boundingClientRect, clipRect)) {
      return clipRect;
    }

    const area = getScrollArea(region.actualNode);
    return getBoundingRect(clipRect, {
      left: area.scrollsX ? area.left : clipRect.left,
      right: area.scrollsX ? area.right : clipRect.right,
      top: area.scrollsY ? area.top : clipRect.top,
      bottom: area.scrollsY ? area.bottom : clipRect.bottom
    });
  },
  { primitive: true }
);

const getNearestScrollRegion = memoize(
  function getNearestScrollRegionMemoized(vNode) {
    const parent = getPositioningParent(vNode);
    if (!parent) {
      return;
    }

    return isScrollRegion(parent.actualNode)
      ? parent
      : getNearestScrollRegion(parent);
  },
  { primitive: true }
);

function isScrollRegion(elm) {
  return (
    elm !== document.documentElement &&
    elm !== document.scrollingElement &&
    !!(getScroll(elm) || elm.scrollTop || elm.scrollLeft)
  );
}

function canScrollIntoView(elm, rect) {
  const area = getScrollArea(elm);
  return (
    isInRange(rect.left, rect.right, area.left, area.right) &&
    isInRange(rect.top, rect.bottom, area.top, area.bottom)
  );
}

function isInRange(start, end, rangeStart, rangeEnd) {
  return start === end
    ? start >= rangeStart && start <= rangeEnd
    : start < rangeEnd && end > rangeStart;
}

function getScrollArea(elm) {
  const style = window.getComputedStyle(elm);
  const box = elm.getBoundingClientRect();
  const { scrollLeft, scrollTop, clientWidth, clientHeight } = elm;
  const isScrollable = overflow => ['auto', 'scroll'].includes(overflow);

  const scrollsX = scrollLeft !== 0 || isScrollable(style.overflowX);
  const width = scrollsX ? elm.scrollWidth : clientWidth;
  let left = box.left + elm.clientLeft - scrollLeft;
  if (scrollLeft < 0 || (scrollLeft === 0 && style.direction === 'rtl')) {
    left -= width - clientWidth;
  }

  const scrollsY = scrollTop !== 0 || isScrollable(style.overflowY);
  const height = scrollsY ? elm.scrollHeight : clientHeight;
  let top = box.top + elm.clientTop - scrollTop;
  if (scrollTop < 0 || (scrollTop === 0 && isColumnReverse(style))) {
    top -= height - clientHeight;
  }

  return {
    left,
    right: left + width,
    top,
    bottom: top + height,
    scrollsX: width > clientWidth,
    scrollsY: height > clientHeight
  };
}

function isColumnReverse({ display, flexDirection }) {
  return display.includes('flex') && flexDirection === 'column-reverse';
}
