import memoize from '../../core/utils/memoize';
import { getScroll } from '../../core/utils';
import { getPositioningParent } from './create-grid';
import getOverflowHiddenAncestors, {
  getClippingParent,
  isInlineBox,
  isViewportOverflow
} from './get-overflow-hidden-ancestors';
import getViewportSize from './get-viewport-size';
import { getIntersectionRect } from '../math';
import { callNative, getRelative } from '../../core/utils/native-props';

/**
 * Get the area in which a rect of a node can be seen by moving the scroll regions around it.
 * Scrolling the document is not taken into account.
 * @method getReachableRect
 * @memberof axe.commons.dom
 * @param {VirtualNode} vNode
 * @param {DOMRect} rect
 * @return {DOMRect|null} null if no scroll position shows the rect
 */
export default function getReachableRect(vNode, rect) {
  const region = getNearestScrollRegion(vNode);
  if (!region) {
    return rect;
  }

  const { scrollport, before, after } = getScrollArea(region.actualNode);
  const left = Math.max(rect.left - after.x, scrollport.left);
  const right = Math.min(rect.right + before.x, scrollport.right);
  const top = Math.max(rect.top - after.y, scrollport.top);
  const bottom = Math.min(rect.bottom + before.y, scrollport.bottom);
  if (
    left > right ||
    top > bottom ||
    (left === right && rect.width) ||
    (top === bottom && rect.height)
  ) {
    return null;
  }

  return getReachableRect(region, toRect(left, top, right, bottom));
}

/**
 * Get the rect that an overflow:hidden ancestor clips a node to. If a scroll region in between can
 * bring more content into the ancestor, the rect includes that content.
 * @param {VirtualNode} vNode
 * @param {VirtualNode} ancestor One of the overflow hidden ancestors of vNode
 * @return {DOMRect}
 */
export function getClipRect(vNode, ancestor) {
  const region = getNearestScrollRegion(vNode);
  return region
    ? getScrolledClipRect(region, ancestor)
    : getOverflowRect(ancestor);
}

/**
 * Get the part of a rect that the overflow:hidden ancestors of a node do not clip
 * @param {VirtualNode} vNode
 * @param {DOMRect} rect
 * @return {DOMRect|null}
 */
export function getUnclippedRect(vNode, rect) {
  return getOverflowHiddenAncestors(vNode).reduce(
    (visibleRect, ancestor) =>
      visibleRect &&
      getIntersectionRect(visibleRect, getClipRect(vNode, ancestor)),
    rect
  );
}

export const getScrollRect = memoize(
  function getScrollRectMemoized(region) {
    const rect = region.boundingClientRect;
    let { left, top, right, bottom } = rect;
    let ancestor = region;
    while ((ancestor = getClippingParent(ancestor))) {
      const clipsX = isClipped(ancestor, 'overflow-x');
      const clipsY = isClipped(ancestor, 'overflow-y');
      if (!clipsX && !clipsY) {
        continue;
      }

      const clipRect = getContentClipRect(region, ancestor);
      if (clipsX) {
        left = Math.max(left, clipRect.left);
        right = Math.min(right, clipRect.right);
      }
      if (clipsY) {
        top = Math.max(top, clipRect.top);
        bottom = Math.min(bottom, clipRect.bottom);
      }
    }

    return left < right && top < bottom
      ? toRect(left, top, right, bottom)
      : rect;
  },
  { primitive: true }
);

export function isScrolledBy(vNode, region) {
  while (vNode && vNode !== region) {
    vNode = getClippingParent(vNode);
  }
  return !!vNode;
}

/**
 * Get the box of an overflow:hidden element. If its overflow applies to the viewport, the box
 * includes the viewport.
 * @param {VirtualNode} vNode
 * @return {DOMRect}
 */
export const getOverflowRect = memoize(
  function getOverflowRectMemoized(vNode) {
    const rect = vNode.boundingClientRect;
    if (!isViewportOverflow(vNode.actualNode)) {
      return rect;
    }

    const { width, height } = getViewportSize(window);
    return toRect(
      Math.min(rect.left, 0),
      Math.min(rect.top, 0),
      Math.max(rect.right, width),
      Math.max(rect.bottom, height)
    );
  },
  { primitive: true }
);

const getScrolledClipRect = memoize(
  function getScrolledClipRectMemoized(region, ancestor) {
    const overflowRect = getOverflowRect(ancestor);
    if (region === ancestor || !isScrolledBy(region, ancestor)) {
      return overflowRect;
    }

    const clipRect = getClipRect(region, ancestor);
    const { scrollport, before, after } = getScrollArea(region.actualNode);
    const visibleRect = getIntersectionRect(
      scrollport,
      getContentClipRect(region, ancestor)
    );
    if (!visibleRect || visibleRect.width < 2 || visibleRect.height < 2) {
      return clipRect;
    }

    return toRect(
      visibleRect.left - before.x,
      visibleRect.top - before.y,
      visibleRect.right + after.x,
      visibleRect.bottom + after.y
    );
  },
  { primitive: true }
);

function getContentClipRect(vNode, ancestor) {
  const clipRect = getClipRect(vNode, ancestor);
  return clipRect === getOverflowRect(ancestor) &&
    !isViewportOverflow(ancestor.actualNode)
    ? getPaddingRect(ancestor.actualNode)
    : clipRect;
}

function isClipped(vNode, overflowProp) {
  const overflow = vNode.getComputedStylePropertyValue(overflowProp);
  return (
    !isInlineBox(vNode) &&
    (overflow === 'hidden' ||
      (overflow === 'clip' &&
        ['', '0px'].includes(
          vNode.getComputedStylePropertyValue('overflow-clip-margin')
        )))
  );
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
    !!(
      getScroll(elm) ||
      getRelative(elm, 'scrollTop') ||
      getRelative(elm, 'scrollLeft')
    )
  );
}

function getScrollArea(elm) {
  const style = window.getComputedStyle(elm);
  const scale = getScale(elm);
  const reversed = getReversedAxes(style);
  const x = getScrollDistances(
    getRelative(elm, 'scrollLeft'),
    getRelative(elm, 'scrollWidth') - getRelative(elm, 'clientWidth'),
    style.overflowX,
    reversed.x
  );
  const y = getScrollDistances(
    getRelative(elm, 'scrollTop'),
    getRelative(elm, 'scrollHeight') - getRelative(elm, 'clientHeight'),
    style.overflowY,
    reversed.y
  );

  return {
    scrollport: getPaddingRect(elm),
    before: { x: x.before * scale.x, y: y.before * scale.y },
    after: { x: x.after * scale.x, y: y.after * scale.y }
  };
}

function getScrollDistances(offset, distance, overflow, isReversed) {
  if (offset === 0 && !['auto', 'scroll'].includes(overflow)) {
    return { before: 0, after: 0 };
  }

  const before =
    offset < 0 || (offset === 0 && isReversed) ? distance + offset : offset;
  return { before, after: Math.max(distance - before, 0) };
}

function getReversedAxes({ display, direction, flexDirection, writingMode }) {
  const isFlex = display.includes('flex');
  const isInlineReversed =
    (direction === 'rtl') !== (writingMode === 'sideways-lr');
  const inline =
    isInlineReversed !== (isFlex && flexDirection === 'row-reverse');
  const block =
    /-rl$/.test(writingMode) !== (isFlex && flexDirection === 'column-reverse');

  return /^(vertical|sideways)/.test(writingMode)
    ? { x: block, y: inline }
    : { x: inline, y: block };
}

function getPaddingRect(elm) {
  const box = callNative(elm, 'getBoundingClientRect');
  const scale = getScale(elm);
  const clientLeft = getRelative(elm, 'clientLeft');
  const clientTop = getRelative(elm, 'clientTop');
  const clientRight = clientLeft + getRelative(elm, 'clientWidth');
  const clientBottom = clientTop + getRelative(elm, 'clientHeight');
  const offsetWidth = getRelative(elm, 'offsetWidth') ?? clientRight;
  const offsetHeight = getRelative(elm, 'offsetHeight') ?? clientBottom;
  return toRect(
    box.left + clientLeft * scale.x,
    box.top + clientTop * scale.y,
    box.right - (offsetWidth - clientRight) * scale.x,
    box.bottom - (offsetHeight - clientBottom) * scale.y
  );
}

function getScale(elm) {
  const box = callNative(elm, 'getBoundingClientRect');
  return {
    x: getRatio(box.width, getRelative(elm, 'offsetWidth')),
    y: getRatio(box.height, getRelative(elm, 'offsetHeight'))
  };
}

function getRatio(size, roundedSize) {
  return !roundedSize || Math.abs(size - roundedSize) < 1
    ? 1
    : size / roundedSize;
}

function toRect(left, top, right, bottom) {
  return {
    left,
    top,
    right,
    bottom,
    width: right - left,
    height: bottom - top
  };
}
