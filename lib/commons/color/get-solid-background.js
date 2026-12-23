import Color from './color';
import elementHasImage from './element-has-image';
import getOwnBackgroundColor from './get-own-background-color';
import incompleteData from './incomplete-data';
import { isSvgText } from './svg-text';
import { containsPoint } from '../dom/get-rect-stack';
import getNodeGrid from '../dom/get-node-grid';
import getVisibleChildTextRects from '../dom/get-visible-child-text-rects';

const graphicNodeNames = ['img', 'canvas', 'object', 'iframe', 'video', 'svg'];

/**
 * Find the element that paints the background of a text, when it is certain
 * that only ancestors of the text are at the position of the text, and that
 * they are painted in tree order without any effects.
 * @private
 * @param {VirtualNode} vNode
 * @return {VirtualNode|null}
 */
export default function getSolidBackground(vNode) {
  const grid = getNodeGrid(vNode);
  if (
    !grid ||
    grid.container ||
    !isPaintedInTreeOrder(vNode) ||
    !getPaintedAncestor(vNode) ||
    vNode.actualNode === document.body ||
    vNode.actualNode === document.documentElement ||
    vNode.props.nodeName === 'slot' ||
    isSvgText(vNode)
  ) {
    return null;
  }

  const painted = getPaintedAncestor(vNode);
  const rects = getVisibleChildTextRects(vNode.actualNode);
  let ancestors = null;
  for (const rect of rects) {
    const found = getAncestorsAtPoint(grid, rect, vNode);
    if (!found || (ancestors && !isSameList(ancestors, found))) {
      return null;
    }
    ancestors = found;
  }
  return ancestors?.includes(painted) ? painted : null;
}

/**
 * Whether an element and its ancestors are painted from the outside in, and
 * nothing but their backgrounds decides which color is behind a text.
 * @private
 * @param {VirtualNode} vNode
 * @return {Boolean}
 */
export function isPaintedInTreeOrder(vNode) {
  return (vNode._isPaintedInTreeOrder ??= vNode.parent
    ? isPaintedInTreeOrder(vNode.parent) && hasPlainPaint(vNode)
    : vNode.actualNode === document.documentElement &&
      hasPlainPaint(vNode) &&
      vNode.getComputedStylePropertyValue('background-image') === 'none');
}

function hasPlainPaint(vNode) {
  const { nodeName } = vNode.props;
  return (
    !vNode.shadowId &&
    vNode.getComputedStylePropertyValue('opacity') === '1' &&
    vNode.getComputedStylePropertyValue('mix-blend-mode') === 'normal' &&
    vNode.getComputedStylePropertyValue('filter') === 'none' &&
    !vNode.getComputedStylePropertyValue('z-index').startsWith('-') &&
    ((nodeName !== 'td' && nodeName !== 'th') ||
      vNode.actualNode.rowSpan === 1) &&
    getBackgroundAlpha(vNode) !== null
  );
}

function getPaintedAncestor(vNode) {
  return (vNode._paintedAncestor ??= isPainted(vNode)
    ? vNode
    : vNode.parent && getPaintedAncestor(vNode.parent));
}

function isPainted(vNode) {
  return (
    !!vNode._grid &&
    (getBackgroundAlpha(vNode) !== 0 ||
      vNode.getComputedStylePropertyValue('background-image') !== 'none' ||
      graphicNodeNames.includes(vNode.props.nodeName))
  );
}
