describe('table.getScope', () => {
  const html = axe.testUtils.html;

  function $id(id) {
    return document.getElementById(id);
  }

  const fixture = $id('fixture');
  const fixtureSetup = axe.testUtils.fixtureSetup;

  it('returns false for TD without scope attribute', () => {
    fixture.innerHTML = html`
      <table>
        <tr>
          <td></td>
          <td id="target">1</td>
        </tr>
        <tr>
          <th>2</th>
          <td>ok</td>
        </tr>
      </table>
    `;

    const target = $id('target');
    fixtureSetup();
    assert.equal(axe.commons.table.getScope(target), false);
  });

  it('throws if it is not passed a data cell', () => {
    assert.throws(() => {
      axe.commons.table.getScope();
    }, TypeError);

    const node = document.createElement('tr');
    axe.utils.getFlattenedTree(node);

    assert.throws(() => {
      axe.commons.table.getScope(node);
    }, TypeError);
  });

  it('does not throw if it is passed a data cell', () => {
    const node = document.createElement('td');
    axe.utils.getFlattenedTree(node);
    assert.doesNotThrow(() => {
      axe.commons.table.getScope(node);
    });
  });

  describe('auto scope', () => {
    it('return `auto` with implicit row and col scope', () => {
      fixture.innerHTML = html`
        <table>
          <tr>
            <th id="target">1</th>
            <td>ok</td>
          </tr>
          <tr>
            <td>ok</td>
            <td>ok</td>
          </tr>
        </table>
      `;

      const target = $id('target');
      axe.testUtils.flatTreeSetup(fixture.firstElementChild);
      assert.equal(axe.commons.table.getScope(target), 'auto');
    });

    it('return `auto` with implicit row and col scope, not in the first column', () => {
      fixture.innerHTML = html`
        <table>
          <tr>
            <td></td>
            <th id="target">1</th>
          </tr>
          <tr>
            <th>2</th>
            <td>ok</td>
            <td></td>
          </tr>
        </table>
      `;

      const target = $id('target');
      axe.testUtils.flatTreeSetup(fixture.firstElementChild);
      assert.equal(axe.commons.table.getScope(target), 'auto');
    });

    it('return `auto` with implicit row and col scope, not in the first row', () => {
      fixture.innerHTML = html`
        <table>
          <tr>
            <td></td>
            <th>1</th>
          </tr>
          <tr>
            <th id="target">2</th>
            <td>ok</td>
            <td></td>
          </tr>
        </table>
      `;

      const target = $id('target');
      axe.testUtils.flatTreeSetup(fixture.firstElementChild);
      assert.equal(axe.commons.table.getScope(target), 'auto');
    });

    it('return `auto` without an actualNode or in the tree', () => {
      const serialNode = new axe.SerialVirtualNode({
        nodeName: 'th'
      });

      assert.equal(axe.commons.table.getScope(serialNode), 'auto');
    });
  });

  describe('col scope', () => {
    it('returns `col` with explicit col scope on TH', () => {
      fixture.innerHTML = html`
        <table>
          <tr>
            <td></td>
            <th id="target" scope="col">1</th>
          </tr>
          <tr>
            <th>2</th>
            <td>ok</td>
            <td></td>
          </tr>
        </table>
      `;

      const target = $id('target');
      fixtureSetup();
      assert.equal(axe.commons.table.getScope(target), 'col');
    });

    it('returns `colgroup` with explicit colgroup scope on TH', () => {
      fixture.innerHTML = html`
        <table>
          <tr>
            <td></td>
            <th id="target" scope="colgroup">1</th>
          </tr>
          <tr>
            <th>2</th>
            <td>ok</td>
            <td></td>
          </tr>
        </table>
      `;

      const target = $id('target');
      fixtureSetup();
      assert.equal(axe.commons.table.getScope(target), 'colgroup');
    });

    it('returns `col` with explicit col scope on TD', () => {
      fixture.innerHTML = html`
        <table>
          <tr>
            <td></td>
            <td id="target" scope="col">1</td>
          </tr>
          <tr>
            <th>2</th>
            <td>ok</td>
          </tr>
        </table>
      `;

      const target = $id('target');
      fixtureSetup();
      assert.equal(axe.commons.table.getScope(target), 'col');
    });

    it('returns `col` with role = columnheader on TD', () => {
      fixture.innerHTML = html`
        <table>
          <tr>
            <td></td>
            <td id="target" scope="row" role="columnheader">1</td>
          </tr>
          <tr>
            <th>2</th>
            <td>ok</td>
          </tr>
        </table>
      `;

      const target = $id('target');
      fixtureSetup();
      assert.equal(axe.commons.table.getScope(target), 'col');
    });

    it('returns `col` when part of a row of all TH elements', () => {
      fixture.innerHTML = html`
        <table>
          <tr>
            <th></th>
            <th id="target">1</th>
          </tr>
          <tr>
            <td>2</td>
            <td>ok</td>
          </tr>
        </table>
      `;

      const target = $id('target');
      axe.testUtils.flatTreeSetup(fixture.firstElementChild);
      assert.equal(axe.commons.table.getScope(target), 'col');
    });

    it('returns `col` when part of both a row and a column of all TH elements', () => {
      fixture.innerHTML = html`
        <table>
          <tr>
            <th id="target">1</th>
            <th></th>
          </tr>
          <tr>
            <th>2</th>
            <td>ok</td>
          </tr>
        </table>
      `;

      const target = $id('target');
      axe.testUtils.flatTreeSetup(fixture.firstElementChild);
      assert.equal(axe.commons.table.getScope(target), 'col');
    });

    it('understands colspan on the table', () => {
      fixture.innerHTML = html`
        <table>
          <tr>
            <th colspan="2"></th>
          </tr>
          <tr>
            <th id="target"></th>
            <th></th>
          </tr>
          <tr>
            <td></td>
            <td></td>
          </tr>
        </table>
      `;
      const target = $id('target');
      axe.testUtils.flatTreeSetup(fixture.firstElementChild);
      assert.equal(axe.commons.table.getScope(target), 'col');
    });

    it('understands colspan on the cell', () => {
      fixture.innerHTML = html`
        <table>
          <tr>
            <th id="target" colspan="2"></th>
          </tr>
          <tr>
            <td></td>
            <td></td>
          </tr>
        </table>
      `;
      const target = $id('target');
      axe.testUtils.flatTreeSetup(fixture.firstElementChild);
      assert.equal(axe.commons.table.getScope(target), 'col');
    });
  });

  describe('row scope', () => {
    it('returns `row` with explicit row scope on TH', () => {
      fixture.innerHTML = html`
        <table>
          <tr>
            <td></td>
            <th>1</th>
          </tr>
          <tr>
            <th id="target" scope="row">2</th>
            <td>ok</td>
            <td></td>
          </tr>
        </table>
      `;

      const target = $id('target');
      fixtureSetup();
      assert.equal(axe.commons.table.getScope(target), 'row');
    });

    it('returns `rowgroup` with explicit rowgroup scope on TH', () => {
      fixture.innerHTML = html`
        <table>
          <tr>
            <td></td>
            <th>1</th>
          </tr>
          <tr>
            <th id="target" scope="rowgroup">2</th>
            <td>ok</td>
            <td></td>
          </tr>
        </table>
      `;

      const target = $id('target');
      fixtureSetup();
      assert.equal(axe.commons.table.getScope(target), 'rowgroup');
    });

    it('returns `row` with explicit row scope on TD', () => {
      fixture.innerHTML = html`
        <table>
          <tr>
            <td></td>
            <td>1</td>
          </tr>
          <tr>
            <td id="target" scope="row">2</td>
            <td>ok</td>
          </tr>
        </table>
      `;

      const target = $id('target');
      fixtureSetup();
      assert.equal(axe.commons.table.getScope(target), 'row');
    });

    it('returns `row` with role = rowheader on TD', () => {
      fixture.innerHTML = html`
        <table>
          <tr>
            <td></td>
            <td>1</td>
          </tr>
          <tr>
            <td id="target" scope="col" role="rowheader">2</td>
            <td>ok</td>
          </tr>
        </table>
      `;

      const target = $id('target');
      fixtureSetup();
      assert.equal(axe.commons.table.getScope(target), 'row');
    });

    it('returns `row` when part of a column of all TH elements', () => {
      fixture.innerHTML = html`
        <table>
          <tr>
            <th></th>
            <td>1</td>
          </tr>
          <tr>
            <th id="target">2</th>
            <td>ok</td>
          </tr>
        </table>
      `;

      const target = $id('target');
      axe.testUtils.flatTreeSetup(fixture.firstElementChild);
      assert.equal(axe.commons.table.getScope(target), 'row');
    });

    it('understands rowspan in the table', () => {
      fixture.innerHTML = html`
        <table>
          <tr>
            <th rowspan="2"></th>
            <th></th>
            <th></th>
          </tr>
          <tr>
            <th id="target"></th>
            <td></td>
          </tr>
        </table>
      `;
      const target = $id('target');
      axe.testUtils.flatTreeSetup(fixture.firstElementChild);
      assert.equal(axe.commons.table.getScope(target), 'row');
    });

    it('understands rowspan on the cell', () => {
      fixture.innerHTML = html`
        <table>
          <tr>
            <th></th>
            <th></th>
          </tr>
          <tr>
            <th id="target" rowspan="2"></th>
            <td></td>
          </tr>
          <tr>
            <td></td>
          </tr>
        </table>
      `;
      const target = $id('target');
      axe.testUtils.flatTreeSetup(fixture.firstElementChild);
      assert.equal(axe.commons.table.getScope(target), 'row');
    });
  });

  it('does not throw on empty rows', () => {
    fixture.innerHTML = html`
      <table>
        <tr></tr>
        <tr>
          <th id="target">foo</th>
          <td>bar</td>
        </tr>
      </table>
    `;
    const target = $id('target');
    axe.testUtils.flatTreeSetup(fixture.firstElementChild);
    assert.equal(axe.commons.table.getScope(target), 'auto');
  });

  ['thead', 'table', 'div'].forEach(parentName => {
    it(`returns auto for a TH that a script put directly in a ${parentName}`, () => {
      const table = document.createElement('table');
      const parent = document.createElement(parentName);
      const target = document.createElement('th');
      parent.append(target);
      if (parentName === 'thead') {
        table.append(parent);
      }
      fixtureSetup(parentName === 'thead' ? table : parent);
      assert.equal(axe.commons.table.getScope(target), 'auto');
      assert.equal(axe.commons.aria.getRole(target), 'columnheader');
    });
  });

  ['div', 'tr'].forEach(parentName => {
    it(`lets rules report other elements next to a TD in a ${parentName} without a table`, async () => {
      const wrapper = document.createElement('div');
      wrapper.innerHTML =
        '<div role="button">Hello <a href="#">world</a></div>' +
        '<button aria-label="Send">Buy</button>';
      const parent = document.createElement(parentName);
      const target = document.createElement('td');
      parent.append(target);
      wrapper.append(parent);
      fixtureSetup(wrapper);
      assert.equal(axe.commons.aria.getRole(target), 'cell');

      const { violations, incomplete } = await axe.run(fixture, {
        runOnly: ['nested-interactive', 'label-content-name-mismatch'],
        rules: { 'label-content-name-mismatch': { enabled: true } }
      });
      assert.lengthOf(incomplete, 0);
      assert.deepEqual(
        violations.map(({ id, nodes }) => [id, nodes.length]),
        [
          ['label-content-name-mismatch', 1],
          ['nested-interactive', 1]
        ]
      );
    });
  });

  it('lets rules report other elements next to a TH outside a row', async () => {
    const table = document.createElement('table');
    const layoutTable = document.createElement('table');
    layoutTable.setAttribute('role', 'none');
    [table, layoutTable].forEach(elm => {
      const thead = document.createElement('thead');
      thead.append(document.createElement('th'));
      elm.append(thead);
    });
    const button = document.createElement('div');
    button.setAttribute('role', 'button');
    button.innerHTML = '<a href="#">world</a>';
    const wrapper = document.createElement('div');
    wrapper.append(table, layoutTable, button);
    fixtureSetup(wrapper);

    const { violations, incomplete } = await axe.run(fixture, {
      runOnly: ['nested-interactive', 'empty-table-header']
    });
    assert.lengthOf(incomplete, 0);
    assert.deepEqual(
      violations.map(({ id, nodes }) => [id, nodes.length]),
      [
        ['empty-table-header', 1],
        ['nested-interactive', 1]
      ]
    );
  });
});
