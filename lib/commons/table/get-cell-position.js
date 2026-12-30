import toGrid from './to-grid';
import findUp from '../dom/find-up';
import cache from '../../core/base/cache';
import { memoize } from '../../core/utils';

/**
 * Get the x, y coordinates of a table cell; normalized for rowspan and colspan
 * @method getCellPosition
 * @memberof axe.commons.table
 * @instance
 * @param  {HTMLTableCellElement} cell The table cell of which to get the position
 * @return {Object} Object with `x` and `y` properties of the coordinates
 */
function getCellPosition(cell, tableGrid) {
  let rowIndex, index;
  if (!tableGrid) {
    tableGrid = toGrid(findUp(cell, 'table'));
  }

  const lookup = cache.get('isRunning') && getPositionLookup(tableGrid);
  if (lookup) {
    return lookup(cell);
  }

  for (rowIndex = 0; rowIndex < tableGrid.length; rowIndex++) {
    if (tableGrid[rowIndex]) {
      index = tableGrid[rowIndex].indexOf(cell);
      if (index !== -1) {
        return {
          x: index,
          y: rowIndex
        };
      }
    }
  }
}

const getPositionLookup = memoize(function createLookup(tableGrid) {
  if (!Array.isArray(tableGrid) || !tableGrid.every(Array.isArray)) {
    return undefined;
  }
  const positions = new Map();
  let nextRow = 0;

  return cell => {
    while (!positions.has(cell) && nextRow < tableGrid.length) {
      const y = nextRow++;
      tableGrid[y]?.forEach((gridCell, x) => {
        if (!positions.has(gridCell)) {
          positions.set(gridCell, { x, y });
        }
      });
    }
    return positions.get(cell);
  };
});

export default memoize(getCellPosition);
