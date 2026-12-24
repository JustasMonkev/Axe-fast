import getNodeGrid from './get-node-grid';
import getBounds from '../math/get-bounds';
import { isInFixedTree } from './is-fixed-position';

/**
 * Find the elements in the grid cells around a node.
 * @method findNearbyElms
 * @memberof axe.commons.dom
 * @param {VirtualNode} vNode
 * @param {Number} [margin=0] Distance around the node's bounding box to look for elements
 * @param {Object} [options]
 * @param {Boolean} [options.withinMargin=false] Only return elements whose bounding box overlaps the node's bounding box grown by margin. By default, every element in those grid cells is returned, even if it is further away.
 * @returns {VirtualNode[]}
 */
export default function findNearbyElms(
  vNode,
  margin = 0,
  { withinMargin = false } = {}
) {
  const grid = getNodeGrid(vNode);
  if (!grid?.cells?.length) {
    return []; // Elements not in the grid don't have ._grid
  }
  const rect = vNode.boundingClientRect;
  const selfIsFixed = isInFixedTree(vNode);
  const cells = grid.getCells(grid.getGridPositionOfRect(rect, margin));
  const left = rect.left - margin;
  const top = rect.top - margin;
  const marginBounds = {
    left,
    top,
    right: left + (rect.width + margin * 2),
    bottom: top + (rect.height + margin * 2)
  };

  const neighbors = new Set();
  for (const cell of cells) {
    for (const vNeighbor of cell) {
      if (
        vNeighbor !== vNode &&
        (!withinMargin || intersects(marginBounds, getBounds(vNeighbor))) &&
        selfIsFixed === isInFixedTree(vNeighbor)
      ) {
        neighbors.add(vNeighbor);
      }
    }
  }

  return [...neighbors];
}

function intersects(boundsA, boundsB) {
  return (
    boundsA.left < boundsB.right &&
    boundsB.left < boundsA.right &&
    boundsA.top < boundsB.bottom &&
    boundsB.top < boundsA.bottom &&
    !isEmpty(boundsA) &&
    !isEmpty(boundsB)
  );
}

function isEmpty({ left, top, right, bottom }) {
  return left >= right || top >= bottom;
}
