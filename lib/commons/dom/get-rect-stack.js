import { compareVisualOrder } from './visually-sort';

/**
 * Return all elements at the center of the rect, sorted front to back.
 * @param {Grid} grid
 * @param {DOMRect} rect
 * @return {Element[]}
 */
export function getRectStack(grid, rect) {
  const nodes = getNodesAtCenter(grid, rect);
  // Elements can overlap in a way that has no single order. WebKit then sorts a
  // copy of the array differently, so only make one when there is a container
  const stack = (grid.container ? getContainerNodes(grid).concat(nodes) : nodes)
    .sort(compareVisualOrder)
    .map(vNode => vNode.actualNode);

  // always make sure html is the last element
  if (!stack.includes(document.documentElement)) {
    stack.push(document.documentElement);
  }
  return stack;
}

/**
 * Return the nodes underneath a scroll region, which are the same for
 * everything inside of it. An element is only ever part of a single grid.
 */
function getContainerNodes(grid) {
  const { container } = grid;
  if (!container) {
    return [];
  }

  if (!grid._containerNodes) {
    const nodes = getNodesAtCenter(
      container._grid,
      container.boundingClientRect
    );
    grid._containerNodes = getContainerNodes(container._grid).concat(nodes);
  }
  return grid._containerNodes;
}

function getNodesAtCenter(grid, { left, top, width, height }) {
  const center = { x: left + width / 2, y: top + height / 2 };
  const x = Math.floor(center.x);
  const y = Math.floor(center.y);
  return grid
    .getCellFromPoint(center)
    .filter(vNode => containsPoint(vNode, x, y));
}

/**
 * Perform an AABB (axis-aligned bounding box) collision check for the point
 * inside of one of the client rects of the node
 */
function containsPoint(vNode, x, y) {
  vNode._flooredRects ??= getFlooredRects(vNode);
  const rects = vNode._flooredRects;
  for (let i = 0; i < rects.length; i += 4) {
    if (
      x >= rects[i] &&
      y >= rects[i + 1] &&
      x < rects[i + 2] &&
      y < rects[i + 3]
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Return a flat list of left, top, right, bottom for each client rect. Account
 * for differences in how browsers handle floating point precision of bounding
 * rects
 */
function getFlooredRects(vNode) {
  const rects = [];
  vNode.clientRects.forEach(({ left, top, width, height }) => {
    rects.push(
      Math.floor(left),
      Math.floor(top),
      Math.floor(left + width),
      Math.floor(top + height)
    );
  });
  return rects;
}
