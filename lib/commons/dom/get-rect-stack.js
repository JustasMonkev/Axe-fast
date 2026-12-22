import { compareVisualOrder } from './visually-sort';

export function getRectStack(grid, rect) {
  const nodes = getNodesAtCenter(grid, rect);
  const stack = (grid.container ? getContainerNodes(grid).concat(nodes) : nodes)
    .sort(compareVisualOrder)
    .map(vNode => vNode.actualNode);

  const htmlIndex = stack.indexOf(document.documentElement);
  if (htmlIndex !== -1) {
    stack.splice(htmlIndex, 1);
  }
  stack.push(document.documentElement);
  return stack;
}

function getContainerNodes(grid) {
  let { container } = grid;
  while (container && !container._grid) {
    container = container.parent;
  }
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

function containsPoint(vNode, x, y) {
  vNode._flooredRects ??= (vNode._gridClientRects ?? vNode.clientRects).map(
    ({ left, top, width, height }) => ({
      left: Math.floor(left),
      top: Math.floor(top),
      right: Math.floor(left + width),
      bottom: Math.floor(top + height)
    })
  );
  return vNode._flooredRects.some(
    ({ left, top, right, bottom }) =>
      x >= left && y >= top && x < right && y < bottom
  );
}
