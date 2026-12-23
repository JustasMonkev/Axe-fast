import { compareVisualOrder } from './visually-sort';

export function getRectStack(grid, { left, top, width, height }) {
  const center = { x: left + width / 2, y: top + height / 2 };
  const nodes = getNodesAtPoint(grid, center);
  const stack = (
    grid.container ? getContainerNodes(grid, center).concat(nodes) : nodes
  )
    .sort(compareVisualOrder)
    .map(vNode => vNode.actualNode);

  const htmlIndex = stack.indexOf(document.documentElement);
  if (htmlIndex !== -1) {
    stack.splice(htmlIndex, 1);
  }
  stack.push(document.documentElement);
  return stack;
}

function getContainerNodes(grid, { x, y }) {
  const unplaced = [];
  let { container } = grid;
  let isInFlow = true;
  while (container && !container._grid) {
    if (
      container._subGrid?.skippedOverflow ||
      (unplaced.length && isInFlow && isPainted(container))
    ) {
      unplaced.push(container);
    }
    isInFlow &&=
      container.getComputedStylePropertyValue('float') === 'none' &&
      !['absolute', 'fixed'].includes(
        container.getComputedStylePropertyValue('position')
      );
    container = container.parent;
  }
  if (!container) {
    return unplaced;
  }

  const { left, top, width, height } =
    container._gridClientRects?.[0] ?? container.boundingClientRect;
  const point = {
    x: keepInside(x, left, width),
    y: keepInside(y, top, height)
  };
  return unplaced.concat(
    getContainerNodes(container._grid, point),
    getNodesAtPoint(container._grid, point)
  );
}

function isPainted(vNode) {
  return (
    vNode.getComputedStylePropertyValue('visibility') === 'visible' &&
    vNode.getComputedStylePropertyValue('display') !== 'contents'
  );
}

function keepInside(position, start, size) {
  const isInside =
    position >= start && Math.floor(position) < Math.floor(start + size);
  return isInside ? position : start + size / 2;
}

function getNodesAtPoint(grid, point) {
  const x = Math.floor(point.x);
  const y = Math.floor(point.y);
  return grid
    .getCellFromPoint(point)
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
