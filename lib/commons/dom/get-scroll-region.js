import memoize from '../../core/utils/memoize';
import { getScroll } from '../../core/utils';
import { getPositioningParent } from './create-grid';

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
  const style = window.getComputedStyle(elm);
  const box = elm.getBoundingClientRect();
  const { scrollLeft, scrollTop } = elm;
  const isFlex = style.display.includes('flex');

  return (
    isInScrollArea(rect.left, rect.right, {
      start: box.left + elm.clientLeft,
      clientSize: elm.clientWidth,
      scrollSize: elm.scrollWidth,
      scrolled: scrollLeft,
      canScroll: scrollLeft !== 0 || /auto|scroll/.test(style.overflowX),
      isReversed: scrollLeft < 0 || (!scrollLeft && style.direction === 'rtl')
    }) &&
    isInScrollArea(rect.top, rect.bottom, {
      start: box.top + elm.clientTop,
      clientSize: elm.clientHeight,
      scrollSize: elm.scrollHeight,
      scrolled: scrollTop,
      canScroll: scrollTop !== 0 || /auto|scroll/.test(style.overflowY),
      isReversed:
        scrollTop < 0 ||
        (!scrollTop && isFlex && style.flexDirection === 'column-reverse')
    })
  );
}

function isInScrollArea(
  start,
  end,
  { start: areaStart, clientSize, scrollSize, scrolled, canScroll, isReversed }
) {
  const size = canScroll ? scrollSize : clientSize;
  areaStart -= scrolled + (isReversed ? size - clientSize : 0);
  const areaEnd = areaStart + size;

  return start === end
    ? start >= areaStart && start <= areaEnd
    : start < areaEnd && end > areaStart;
}
