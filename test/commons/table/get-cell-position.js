describe('table.getCellPosition', () => {
  const html = axe.testUtils.html;
  const fixture = document.getElementById('fixture');

  afterEach(() => {
    fixture.innerHTML = '';
    axe._tree = undefined;
  });

  it('should get x, y coordinates given a cell', () => {
    fixture.innerHTML = html`
      <table>
        <tr>
          <td></td>
          <td></td>
          <td></td>
        </tr>
        <tr>
          <td></td>
          <td id="target"></td>
          <td></td>
        </tr>
        <tr>
          <td></td>
          <td></td>
          <td></td>
        </tr>
      </table>
    `;

    const target = document.getElementById('target');

    axe.testUtils.flatTreeSetup(fixture.firstElementChild);
    assert.deepEqual(axe.commons.table.getCellPosition(target), {
      x: 1,
      y: 1
    });
  });

  it('should handle colspans', () => {
    fixture.innerHTML = html`
      <table>
        <tr>
          <td></td>
          <td></td>
          <td></td>
        </tr>
        <tr>
          <td colspan="2"></td>
          <td id="target"></td>
        </tr>
        <tr>
          <td></td>
          <td></td>
          <td></td>
        </tr>
      </table>
    `;

    const target = document.getElementById('target');

    axe.testUtils.flatTreeSetup(fixture.firstElementChild);
    assert.deepEqual(axe.commons.table.getCellPosition(target), {
      x: 2,
      y: 1
    });
  });

  it('should handle rowspans', () => {
    fixture.innerHTML = html`
      <table>
        <tr>
          <td rowspan="2"></td>
          <td></td>
          <td></td>
        </tr>
        <tr>
          <td></td>
          <td id="target"></td>
        </tr>
        <tr>
          <td></td>
          <td></td>
          <td></td>
        </tr>
      </table>
    `;

    const target = document.getElementById('target');

    axe.testUtils.flatTreeSetup(fixture.firstElementChild);
    assert.deepEqual(axe.commons.table.getCellPosition(target), {
      x: 2,
      y: 1
    });
  });

  it('should handle rowspans and colspans', () => {
    fixture.innerHTML = html`
      <table>
        <tr>
          <td rowspan="2" colspan="2"></td>
          <td></td>
        </tr>
        <tr>
          <td id="target"></td>
        </tr>
        <tr>
          <td></td>
          <td></td>
          <td></td>
        </tr>
      </table>
    `;

    const target = document.getElementById('target');

    axe.testUtils.flatTreeSetup(fixture.firstElementChild);
    assert.deepEqual(axe.commons.table.getCellPosition(target), {
      x: 2,
      y: 1
    });
  });

  it('should handle intermittent empty rows', () => {
    fixture.innerHTML = html`
      <table>
        <tr>
          <td></td>
          <td></td>
          <td></td>
        </tr>
        <tr></tr>
        <tr>
          <td></td>
          <td id="target"></td>
          <td></td>
        </tr>
        <tr>
          <td></td>
          <td></td>
          <td></td>
        </tr>
        <tr></tr>
      </table>
    `;

    const target = document.getElementById('target');

    axe.testUtils.flatTreeSetup(fixture.firstElementChild);
    assert.deepEqual(axe.commons.table.getCellPosition(target), {
      x: 1,
      y: 2
    });
  });

  it('reads each row of the grid a fixed number of times during a run', () => {
    const rows = '<tr><td></td><td></td></tr>'.repeat(50);
    fixture.innerHTML = `<table>${rows}</table>`;
    axe.testUtils.flatTreeSetup(fixture.firstElementChild);
    axe._cache.set('isRunning', true);
    let reads = 0;
    const tableGrid = new Proxy(
      axe.commons.table.toGrid(fixture.firstElementChild),
      {
        get(target, key) {
          reads += /^\d+$/.test(String(key)) ? 1 : 0;
          return target[key];
        }
      }
    );

    Array.from(fixture.querySelectorAll('td')).forEach((cell, index) => {
      assert.deepEqual(axe.commons.table.getCellPosition(cell, tableGrid), {
        x: index % 2,
        y: Math.floor(index / 2)
      });
    });
    assert.isAtMost(reads, 100);
  });

  it('returns undefined for a cell that is not in the grid', () => {
    fixture.innerHTML = '<table><tr><td></td></tr></table>';
    axe.testUtils.flatTreeSetup(fixture.firstElementChild);
    axe._cache.set('isRunning', true);
    const tableGrid = axe.commons.table.toGrid(fixture.firstElementChild);

    assert.isUndefined(
      axe.commons.table.getCellPosition(document.createElement('td'), tableGrid)
    );
  });

  it('returns undefined during a run when the grid is not an array', () => {
    fixture.innerHTML = '<table><tr><td></td></tr></table>';
    axe.testUtils.flatTreeSetup(fixture.firstElementChild);
    axe._cache.set('isRunning', true);

    assert.isUndefined(
      axe.commons.table.getCellPosition(fixture.querySelector('td'), 'grid')
    );
  });

  it('finds a cell that is added to the grid between runs', () => {
    fixture.innerHTML = '<table><tr><td></td></tr></table>';
    axe.testUtils.flatTreeSetup(fixture.firstElementChild);
    const first = fixture.querySelector('td');
    const added = document.createElement('td');
    const tableGrid = [[first]];

    assert.deepEqual(axe.commons.table.getCellPosition(first, tableGrid), {
      x: 0,
      y: 0
    });
    tableGrid.unshift([added]);
    assert.deepEqual(axe.commons.table.getCellPosition(added, tableGrid), {
      x: 0,
      y: 0
    });
  });
});
