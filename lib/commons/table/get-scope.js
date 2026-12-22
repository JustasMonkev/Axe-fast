import toGrid from './to-grid';
import getCellPosition from './get-cell-position';
import findUp from '../dom/find-up';
import { memoize, nodeLookup } from '../../core/utils';
import getExplicitRole from '../aria/get-explicit-role';

/**
 * Determine if a `HTMLTableCellElement` is a column header, if so get the scope of the header
 * @method getScope
 * @memberof axe.commons.table
 * @instance
 * @param {HTMLTableCellElement|AbstractVirtualNode} cell The table cell to test
 * @return {Boolean|String} Returns `false` if not a header, or its scope: `col`, `row`, `colgroup`, `rowgroup` or `auto`
 */
export default function getScope(el) {
  const { vNode, domNode: cell } = nodeLookup(el);

  const scope = vNode.attr('scope');
  const role = getExplicitRole(vNode);

  if (!['td', 'th'].includes(vNode.props.nodeName)) {
    throw new TypeError('Expected TD or TH element');
  }

  if (role === 'columnheader') {
    return 'col';
  } else if (role === 'rowheader') {
    return 'row';
  } else if (['col', 'row', 'colgroup', 'rowgroup'].includes(scope)) {
    return scope;
  } else if (vNode.props.nodeName !== 'th') {
    return false;
  } else if (!vNode.actualNode) {
    return 'auto';
  }
  const table = findUp(cell, 'table');
  const tableGrid = table && toGrid(table);
  const pos = tableGrid && getCellPosition(cell, tableGrid);
  if (!pos) {
    return 'auto';
  }

  // The element is in a row with all th elements, that makes it a column header
  const headerRow = tableGrid[pos.y].every(
    node => node.nodeName.toUpperCase() === 'TH'
  );

  if (headerRow) {
    return 'col';
  }

  // The element is in a column with all th elements, that makes it a row header
  if (isHeaderColumn(pos.x, tableGrid)) {
    return 'row';
  }
  return 'auto';
}

const isHeaderColumn = memoize(function isHeaderColumnMemoized(x, tableGrid) {
  return tableGrid.every(row => row[x]?.nodeName.toUpperCase() === 'TH');
});
