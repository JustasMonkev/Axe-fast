import * as tableUtils from '../../commons/table';
import { sanitize } from '../../commons/text';
import { getExplicitRole } from '../../commons/aria';
import getTextContent from '../../commons/dom/get-text-content';

function thHasDataCellsEvaluate(node) {
  const cells = tableUtils.getAllCells(node);
  const checkResult = this;

  // Get a list of all headers reffed to in this rule
  const reffedHeaders = new Set();
  cells.forEach(cell => {
    const headers = cell.getAttribute('headers');
    if (headers) {
      headers.split(/\s+/).forEach(id => reffedHeaders.add(id));
    }

    const ariaLabel = cell.getAttribute('aria-labelledby');
    if (ariaLabel) {
      ariaLabel.split(/\s+/).forEach(id => reffedHeaders.add(id));
    }
  });

  // Get all the headers
  const headers = cells.filter(cell => {
    if (sanitize(getTextContent(cell)) === '') {
      return false;
    }
    return (
      cell.nodeName.toUpperCase() === 'TH' ||
      ['rowheader', 'columnheader'].indexOf(getExplicitRole(cell)) !== -1
    );
  });

  const tableGrid = tableUtils.toGrid(node);
  const findBelow = createFinder('down', tableUtils.isColumnHeader, tableGrid);
  const findRight = createFinder('right', tableUtils.isRowHeader, tableGrid);

  let out = true;
  headers.forEach(header => {
    if (
      header.getAttribute('id') &&
      reffedHeaders.has(header.getAttribute('id'))
    ) {
      return;
    }

    const pos = tableUtils.getCellPosition(header, tableGrid);

    // ensure column header has at least 1 non-header cell and that the cell is
    // not pointing to a different header
    let hasCell = false;
    if (tableUtils.isColumnHeader(header)) {
      hasCell = findBelow(header, pos);
    }

    // ensure row header has at least 1 non-header cell and that the cell is not
    // pointing to a different header
    if (!hasCell && tableUtils.isRowHeader(header)) {
      hasCell = findRight(header, pos);
    }

    // report the node as having failed
    if (!hasCell) {
      checkResult.relatedNodes(header);
    }

    out = out && hasCell;
  });

  return out ? true : undefined;
}

function createFinder(direction, isHeader, tableGrid) {
  const [lineAxis, axis] = direction === 'down' ? ['x', 'y'] : ['y', 'x'];
  const lines = new Map();

  function getLine(pos) {
    let line = lines.get(pos[lineAxis]);
    const index = pos[axis] - line?.start;
    if (!(index >= 0 && index <= line.cells.length)) {
      line = {
        start: pos[axis],
        cells: tableUtils.traverse(direction, pos, tableGrid),
        next: []
      };
      lines.set(pos[lineAxis], line);
    }
    return line;
  }

  function skipHeaders({ cells, next }, index) {
    let end = index;
    while (end < cells.length && !next[end] && isHeader(cells[end])) {
      end++;
    }
    end = next[end] ?? end;
    for (let i = index; i < end && !next[i]; i++) {
      next[i] = end;
    }
    return end;
  }

  return (header, pos) => {
    const line = getLine(pos);
    const { cells, start } = line;
    let index = skipHeaders(line, pos[axis] - start);
    while (index < cells.length) {
      if (tableUtils.getHeaders(cells[index], tableGrid).includes(header)) {
        return cells[index];
      }
      index = skipHeaders(line, index + 1);
    }
  };
}

export default thHasDataCellsEvaluate;
