import { getNodeFromTree, memoize } from '../../core/utils';
import { sanitize } from '../text';
import { getRectCenter, isPointInRect, getIntersectionRect } from '../math';
import getOverflowHiddenAncestors from './get-overflow-hidden-ancestors';
import { getClipRect } from './get-scroll-region';
import { getRelative } from '../../core/utils/native-props';

const MAX_WHITE_SPACE_SAMPLES = 10;

/**
 * Get the visible text client rects of a node.
 * @method getVisibleChildTextRects
 * @memberof axe.commons.dom
 * @instance
 * @param {Element} node
 */
function getVisibleChildTextRects(node) {
  return getVisibleChildTextRectsVirtual(getNodeFromTree(node));
}

const getVisibleChildTextRectsVirtual = memoize(
  function getVisibleChildTextRectsMemoized(vNode) {
    const node = vNode.actualNode;
    const nodeRect = vNode.boundingClientRect;
    const clientRects = [];
    const clipRects = getOverflowHiddenAncestors(vNode).map(overflowNode =>
      getClipRect(vNode, overflowNode)
    );

    getRelative(node, 'childNodes').forEach(textNode => {
      if (textNode.nodeType !== 3 || sanitize(textNode.nodeValue) === '') {
        return;
      }

      const contentRects = getContentRects(textNode, vNode);
      if (isOutsideNodeBounds(contentRects, nodeRect)) {
        return;
      }

      clientRects.push(...filterHiddenRects(contentRects, clipRects));
    });

    /**
     * if all text rects are larger than the bounds of the node,
     * or goes outside of the bounds of the node, we need to use
     * the nodes bounding rect so we stay within the bounds of the
     * element.
     *
     * @see https://github.com/dequelabs/axe-core/issues/2178
     * @see https://github.com/dequelabs/axe-core/issues/2483
     * @see https://github.com/dequelabs/axe-core/issues/2681
     *
     * also need to resize the nodeRect to fit within the bounds of any overflow: hidden ancestors.
     *
     * @see https://github.com/dequelabs/axe-core/issues/4253
     */
    return clientRects.length
      ? clientRects
      : filterHiddenRects([nodeRect], clipRects);
  },
  { primitive: true }
);
export default getVisibleChildTextRects;

function getContentRects(node, vNode) {
  const range = document.createRange();
  range.selectNodeContents(node);
  const contentRects = Array.from(range.getClientRects());
  if (contentRects.length < 2 || !isWhiteSpaceHangable(vNode)) {
    return contentRects;
  }

  const whiteSpaceWidths = getWhiteSpaceWidths(node);
  return contentRects.filter(
    (rect, i) =>
      i === 0 ||
      !isNextTo(rect, contentRects[i - 1]) ||
      !whiteSpaceWidths.some(width => Math.abs(width - rect.width) < 0.5)
  );
}

function isWhiteSpaceHangable(vNode) {
  const whiteSpace = vNode.getComputedStylePropertyValue('white-space');
  return ['pre-wrap', 'break-spaces'].includes(whiteSpace);
}

function getWhiteSpaceWidths(node) {
  const samples = {};
  const widths = [];
  const range = document.createRange();
  for (const { 0: whiteSpace, index } of node.nodeValue.matchAll(
    /[^\S\u1680]+/g
  )) {
    samples[whiteSpace] = (samples[whiteSpace] ?? 0) + 1;
    if (samples[whiteSpace] > MAX_WHITE_SPACE_SAMPLES) {
      continue;
    }
    range.setStart(node, index);
    range.setEnd(node, index + whiteSpace.length);
    for (const { width } of range.getClientRects()) {
      widths.push(width);
    }
  }
  return widths;
}

function isNextTo(rect, previousRect) {
  return (
    Math.abs(rect.top - previousRect.top) < 0.5 &&
    (Math.abs(rect.left - previousRect.right) < 0.5 ||
      Math.abs(rect.right - previousRect.left) < 0.5)
  );
}

/**
 * Check to see if the text rect size is outside the of the
 * nodes bounding rect. Since we use the midpoint of the element
 * when determining the rect stack we will also use the midpoint
 * of the text rect to determine out of bounds
 */
function isOutsideNodeBounds(rects, nodeRect) {
  return rects.some(rect => {
    const centerPoint = getRectCenter(rect);
    return !isPointInRect(centerPoint, nodeRect);
  });
}

/**
 * Filter out 0 width and height rects (newline characters) and
 * any rects that are outside the bounds of overflow hidden
 * ancestors
 */
function filterHiddenRects(contentRects, clipRects) {
  const visibleRects = [];
  contentRects.forEach(contentRect => {
    // ie11 has newline characters return 0.00998, so we'll say if the
    // line is < 1 it shouldn't be counted
    if (contentRect.width < 1 || contentRect.height < 1) {
      return;
    }

    // update the rect size to fit inside the bounds of all overflow
    // hidden ancestors
    const visibleRect = clipRects.reduce((rect, clipRect) => {
      return rect && getIntersectionRect(rect, clipRect);
    }, contentRect);

    if (visibleRect) {
      visibleRects.push(visibleRect);
    }
  });

  return visibleRects;
}
