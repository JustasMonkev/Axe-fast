import { compareVisualOrder } from './visually-sort';
import { addUnrenderedLayers, isFlexOrGridContainer } from './create-grid';
import elementHasImage from '../color/element-has-image';
import { hasTransparentBackground } from '../color/get-background-stack';
import memoize from '../../core/utils/memoize';
import constants from '../../core/constants';

const MAX_EDGES_TO_SCAN = 64;

export function getRectStack(grid, { left, top, width, height }) {
  const center = { x: left + width / 2, y: top + height / 2 };
  const nodes = getNodesAtPoint(grid, center);
  const stack = (
    grid.container
      ? [...new Set(getContainerNodes(grid, center).concat(nodes))]
      : nodes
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
  let floatSide = null;
  let child = null;
  while (container && !container._grid) {
    if (floatSide && containsFloat(container, child, floatSide)) {
      floatSide = null;
    }
    const isSkipped = container._subGrid?.skippedOverflow;
    const isFilled = unplaced.length && isInFlow && !floatSide;
    if (isSkipped || (isFilled && isPainted(container))) {
      unplaced.push(container);
    }
    if (isSkipped || isFilled) {
      unplaced.push(...getUnrenderedLayers(container, x));
    }
    isInFlow &&= !isOutOfFlow(container);
    floatSide = getFloatSide(container) ?? floatSide;
    child = container;
    container = container.parent;
  }
  if (!container) {
    return unplaced;
  }
  if (container._subGrid?.skippedOverflow) {
    unplaced.push(...getUnrenderedLayers(container, x));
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

function isOutOfFlow(vNode) {
  return ['absolute', 'fixed'].includes(
    vNode.getComputedStylePropertyValue('position')
  );
}

function getFloatSide(vNode) {
  const side = vNode.getComputedStylePropertyValue('float');
  return side === 'none' || isFlexOrGridContainer(vNode.parent) ? null : side;
}

function containsFloat(vNode, child, side) {
  const getStyle = property => vNode.getComputedStylePropertyValue(property);
  if (
    isOutOfFlow(vNode) ||
    getStyle('float') !== 'none' ||
    isFlexOrGridContainer(vNode.parent) ||
    /flow-root|inline-|table|flex|grid/.test(getStyle('display')) ||
    /auto|scroll|hidden/.test(getStyle('overflow')) ||
    /layout|paint|strict|content/.test(getStyle('contain')) ||
    getStyle('content-visibility') === 'auto' ||
    getStyle('column-count') !== 'auto'
  ) {
    return true;
  }

  const after = window.getComputedStyle(vNode.actualNode, '::after');
  return (
    (after.getPropertyValue('content') !== 'none' && isClear(after, side)) ||
    vNode.children
      .slice(vNode.children.indexOf(child) + 1)
      .some(
        ({ props, actualNode }) =>
          props.nodeType === 1 &&
          isClear(window.getComputedStyle(actualNode), side)
      )
  );
}

function isClear(style, side) {
  return (
    ['both', side].includes(style.getPropertyValue('clear')) &&
    style.getPropertyValue('float') === 'none' &&
    !['none', 'inline', 'contents'].includes(style.getPropertyValue('display'))
  );
}

function getUnrenderedLayers(container, x) {
  addUnrenderedLayers();
  return getPaintedLayers(container).filter(
    ({ boundingClientRect: { left, right, width } }) =>
      width === 0 || (x >= left && x <= right)
  );
}

const getPaintedLayers = memoize(
  ({ _unrenderedLayers = [] }) => _unrenderedLayers.flatMap(getPaintedNodes),
  { primitive: true }
);

function getPaintedNodes(vNode) {
  if (
    vNode.getComputedStylePropertyValue('display') === 'none' ||
    vNode.getComputedStylePropertyValue('opacity') === '0'
  ) {
    return [];
  }

  const { actualNode, boundingClientRect } = vNode;
  const nodes = vNode.children
    .filter(
      child =>
        child.props.nodeType === 1 &&
        Math.abs(child.boundingClientRect.height - boundingClientRect.height) <
          1
    )
    .flatMap(getPaintedNodes);
  return isPainted(vNode) &&
    (elementHasImage(actualNode) || !hasTransparentBackground(actualNode))
    ? [vNode, ...nodes]
    : nodes;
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

export function containsPoint(vNode, x, y) {
  const { _flooredEdges: edges } = vNode;
  if (edges.length > MAX_EDGES_TO_SCAN) {
    const row = getEdgesByRow(vNode).get(Math.floor(y / constants.gridSize));
    return !!row && isPointInEdges(row, x, y);
  }
  return isPointInEdges(edges, x, y);
}

function isPointInEdges(edges, x, y) {
  for (let i = 0; i < edges.length; i += 4) {
    if (
      x >= edges[i] &&
      y >= edges[i + 1] &&
      x < edges[i + 2] &&
      y < edges[i + 3]
    ) {
      return true;
    }
  }
  return false;
}

function getEdgesByRow(vNode) {
  const { _flooredEdges: edges, _edgesByRow: known } = vNode;
  if (known?.size === edges.length) {
    return known.rows;
  }

  const rows = new Map();
  for (let i = 0; i < edges.length; i += 4) {
    const [left, top, right, bottom] = edges.slice(i, i + 4);
    const lastRow = Math.floor(bottom / constants.gridSize);
    for (
      let row = Math.floor(top / constants.gridSize);
      row <= lastRow;
      row++
    ) {
      if (!rows.has(row)) {
        rows.set(row, []);
      }
      rows.get(row).push(left, top, right, bottom);
    }
  }
  vNode._edgesByRow = { size: edges.length, rows };
  return rows;
}
