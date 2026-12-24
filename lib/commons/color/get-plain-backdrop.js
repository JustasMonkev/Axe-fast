import Color, { getColorChannels } from './color';
import flattenColors from './flatten-colors';
import getCanvasColor from './get-canvas-color';
import { isSvgText } from './svg-text';
import { isFlexOrGridContainer } from '../dom/create-grid';
import { containsPoint } from '../dom/get-rect-stack';
import getNodeGrid from '../dom/get-node-grid';
import getVisibleChildTextRects from '../dom/get-visible-child-text-rects';

const graphicNodeNames = ['img', 'canvas', 'object', 'iframe', 'video', 'svg'];

/**
 * @typedef {Object} Backdrop
 * @property {VirtualNode[]} vNodes The painted elements behind a text, from front to back, up to one that hides the rest
 * @property {Color|null} color Their combined color, or null if the last one is an image
 * @property {Boolean} showsCanvas If the canvas of the page is visible through the elements
 * @property {Boolean} [hasTransparentColor] If a color was blended with the one below it
 */

/**
 * Find what is painted behind a text. Only answers when all elements at the
 * position of the text are ancestors of it, and are painted in tree order
 * without any effects. Other texts need a stack of elements.
 * @private
 * @param {VirtualNode} vNode
 * @return {Backdrop|undefined}
 */
export default function getPlainBackdrop(vNode) {
  const grid = getNodeGrid(vNode);
  const { actualNode } = vNode;
  const { body, documentElement } = document;
  if (
    !grid ||
    grid.container ||
    !isPaintedInTreeOrder(vNode) ||
    actualNode === body ||
    actualNode === documentElement ||
    vNode.props.nodeName === 'slot' ||
    isSvgText(vNode)
  ) {
    return;
  }

  let ancestors;
  for (const rect of getVisibleChildTextRects(actualNode)) {
    const found = getAncestorsAtPoint(grid, rect, vNode);
    if (!found || (ancestors && !isSameList(found, ancestors))) {
      return;
    }
    ancestors = found;
  }

  const backdrop = ancestors && getBackdrop(vNode);
  return backdrop &&
    backdrop.vNodes.every(bgVNode => ancestors.includes(bgVNode)) &&
    (!backdrop.showsCanvas ||
      ancestors.some(ancestor => ancestor.actualNode === body))
    ? backdrop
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
    vNode.getComputedStylePropertyValue('background-image') === 'none' &&
    (!!vNode._grid || getBackgroundChannels(vNode)?.[3] === 0)
  );
}

function hasPlainPaint(vNode) {
  const { actualNode, shadowId } = vNode;
  return (
    !shadowId &&
    vNode.getComputedStylePropertyValue('opacity') === '1' &&
    vNode.getComputedStylePropertyValue('mix-blend-mode') === 'normal' &&
    vNode.getComputedStylePropertyValue('filter') === 'none' &&
    !isBelowParent(vNode) &&
    getBackgroundChannels(vNode) !== null &&
    (!['td', 'th'].includes(actualNode.localName) || actualNode.rowSpan === 1)
  );
}

function isBelowParent(vNode) {
  return (
    (vNode.getComputedStylePropertyValue('position') !== 'static' ||
      isFlexOrGridContainer(vNode.parent)) &&
    vNode.getComputedStylePropertyValue('z-index').startsWith('-')
  );
}

function getBackdrop(vNode) {
  if (vNode._backdrop === undefined) {
    vNode._backdrop = createBackdrop(vNode);
  }
  return vNode._backdrop;
}

/**
 * Colors are rounded each time they are blended, so the outcome for more than
 * one transparent color depends on how the elements are grouped. Those texts
 * need a stack of elements.
 */
function createBackdrop(vNode) {
  const alpha = vNode._grid ? getBackgroundChannels(vNode)[3] : 0;
  if (vNode._grid && hasImage(vNode)) {
    return { vNodes: [vNode], color: null, showsCanvas: false };
  }
  if (alpha === 0) {
    return vNode.parent ? getBackdrop(vNode.parent) : createCanvasBackdrop();
  }

  const color = new Color().parseString(getBackgroundString(vNode));
  const { red, green, blue } = color;
  const wholeColor = new Color(red, green, blue, alpha);
  if (alpha === 1) {
    return { vNodes: [vNode], color: wholeColor, showsCanvas: false };
  }

  const below = vNode.parent && getBackdrop(vNode.parent);
  const canBlend =
    !below?.hasTransparentColor &&
    ['r', 'g', 'b'].every(channel => color[channel] === wholeColor[channel]);
  if (!below || (below.color && !canBlend)) {
    return null;
  }
  return {
    vNodes: [vNode, ...below.vNodes],
    color: below.color && flattenColors(wholeColor, below.color),
    showsCanvas: below.showsCanvas,
    hasTransparentColor: true
  };
}

function createCanvasBackdrop() {
  return {
    vNodes: [],
    color: flattenColors(new Color(0, 0, 0, 0), getCanvasColor()),
    showsCanvas: true
  };
}

function hasImage(vNode) {
  return (
    vNode.getComputedStylePropertyValue('background-image') !== 'none' ||
    graphicNodeNames.includes(vNode.props.nodeName.toLowerCase())
  );
}

function getBackgroundString(vNode) {
  return vNode.getComputedStylePropertyValue('background-color');
}

function getBackgroundChannels(vNode) {
  return getColorChannels(getBackgroundString(vNode));
}
