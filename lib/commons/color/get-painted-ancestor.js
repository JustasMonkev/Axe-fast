import { getColorChannels } from './color';
import { isSvgText } from './svg-text';
import { containsPoint } from '../dom/get-rect-stack';
import getNodeGrid from '../dom/get-node-grid';
import getVisibleChildTextRects from '../dom/get-visible-child-text-rects';

const graphicNodeNames = ['img', 'canvas', 'object', 'iframe', 'video', 'svg'];

/**
 * Find the element that paints the background of a text. Only answers when all
 * elements at the position of the text are ancestors of it, and are painted in
 * tree order without any effects.
 * @private
 * @param {VirtualNode} vNode
 * @return {VirtualNode|null|undefined} null when nothing is painted, undefined when it takes a full stack to know
 */
export default function getPaintedAncestor(vNode) {
  const grid = getNodeGrid(vNode);
  const { actualNode } = vNode;
  if (
    !grid ||
    grid.container ||
    !isPaintedInTreeOrder(vNode) ||
    actualNode === document.body ||
    actualNode === document.documentElement ||
    vNode.props.nodeName === 'slot' ||
    isSvgText(vNode)
  ) {
    return;
  }

  let ancestors = null;
  for (const rect of getVisibleChildTextRects(actualNode)) {
    const found = getAncestorsAtPoint(grid, rect, vNode);
    if (!found || (ancestors && !isSameList(found, ancestors))) {
      return;
    }
    ancestors = found;
  }

  const painted = getNearestPainted(vNode);
  return ancestors?.some(
    ancestor => (painted?.actualNode ?? document.body) === ancestor.actualNode
  )
    ? painted
    : undefined;
}

function getAncestorsAtPoint(grid, { left, top, width, height }, vNode) {
  const center = { x: left + width / 2, y: top + height / 2 };
  const cell = grid.getCellFromPoint(center);
  const x = Math.floor(center.x);
  const y = Math.floor(center.y);
  const ancestors = [];
  let ancestor = vNode;
  for (let index = cell.length - 1; index >= 0; index--) {
    if (!containsPoint(cell[index], x, y)) {
      continue;
    }
    while (ancestor && ancestor !== cell[index]) {
      ancestor = ancestor.parent;
    }
    if (!ancestor) {
      return null;
    }
    ancestors.push(ancestor);
  }
  return ancestors[0] === vNode ? ancestors : null;
}

function isSameList(listA, listB) {
  return (
    listA.length === listB.length &&
    listA.every((item, index) => item === listB[index])
  );
}

/**
 * Whether an element and its ancestors are painted from the outside in, and
 * only their backgrounds decide which color is behind a text.
 * @private
 * @param {VirtualNode} vNode
 * @return {Boolean}
 */
function isPaintedInTreeOrder(vNode) {
  return (vNode._isPaintedInTreeOrder ??= vNode.parent
    ? isPaintedInTreeOrder(vNode.parent) && hasPlainPaint(vNode)
    : isPlainRoot(vNode) && hasPlainPaint(vNode));
}

function isPlainRoot(vNode) {
  return (
    vNode.actualNode === document.documentElement &&
    vNode.getComputedStylePropertyValue('background-image') === 'none'
  );
}

function hasPlainPaint(vNode) {
  const { actualNode, shadowId } = vNode;
  return (
    !shadowId &&
    vNode.getComputedStylePropertyValue('opacity') === '1' &&
    vNode.getComputedStylePropertyValue('mix-blend-mode') === 'normal' &&
    vNode.getComputedStylePropertyValue('filter') === 'none' &&
    !vNode.getComputedStylePropertyValue('z-index').startsWith('-') &&
    getBackgroundAlpha(vNode) !== undefined &&
    (!['td', 'th'].includes(actualNode.localName) || actualNode.rowSpan === 1)
  );
}

function getNearestPainted(vNode) {
  if (vNode._nearestPainted === undefined) {
    vNode._nearestPainted = isPainted(vNode)
      ? vNode
      : vNode.parent
        ? getNearestPainted(vNode.parent)
        : null;
  }
  return vNode._nearestPainted;
}

function isPainted(vNode) {
  return !!vNode._grid && (getBackgroundAlpha(vNode) !== 0 || hasImage(vNode));
}

export function hasImage(vNode) {
  return (
    vNode.getComputedStylePropertyValue('background-image') !== 'none' ||
    graphicNodeNames.includes(vNode.props.nodeName.toLowerCase())
  );
}

function getBackgroundAlpha(vNode) {
  const channels = getColorChannels(
    vNode.getComputedStylePropertyValue('background-color')
  );
  return channels?.[3];
}
