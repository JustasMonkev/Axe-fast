// Additional tests for createGrid are part of createRectStack tests,
// which is what createGrid was originally part of
describe('create-grid', () => {
  const html = axe.testUtils.html;
  let fixture;
  const createGrid = axe.commons.dom.createGrid;
  const fixtureSetup = axe.testUtils.fixtureSetup;
  const queryFixture = axe.testUtils.queryFixture;
  const gridSize = axe.constants.gridSize;

  function findPositions(grid, vNode) {
    const positions = [];
    grid.loopGridPosition(grid.boundaries, (cell, position) => {
      if (cell.includes(vNode)) {
        positions.push(position);
      }
    });
    return positions;
  }

  it('returns the grid size', () => {
    axe.setup();
    assert.equal(createGrid(), axe.constants.gridSize);
  });

  it('sets ._grid to nodes in the grid', () => {
    fixture = fixtureSetup('<span>Hello world</span>');
    assert.isUndefined(fixture._grid);
    assert.isUndefined(fixture.children[0]._grid);

    createGrid();
    assert.isDefined(fixture._grid);
    assert.isTrue(fixture._grid === fixture.children[0]._grid);
  });

  it('adds elements to the correct cell in the grid', () => {
    fixture = fixtureSetup('<span>Hello world</span>');
    createGrid();
    const positions = findPositions(fixture._grid, fixture.children[0]);
    assert.deepEqual(positions, [{ col: 0, row: 0 }]);
  });

  it('adds large elements to multiple cell', () => {
    fixture = fixtureSetup(html`
      <span style="display: inline-block; width: 300px; height: 300px;">
        Hello world
      </span>
    `);
    createGrid();

    const positions = findPositions(fixture._grid, fixture.children[1]);
    assert.deepEqual(positions, [
      { col: 0, row: 0 },
      { col: 1, row: 0 },
      { col: 0, row: 1 },
      { col: 1, row: 1 }
    ]);
  });

  it('only adds the visible non-overflow area of large elements', () => {
    const vNode = queryFixture(html`
      <div style="overflow: hidden; width: 300px; height: 300px;">
        <span
          id="target"
          style="display: inline-block; width: 1000px; height: 1000px;"
        >
          Hello world
        </span>
      </div>
    `);
    createGrid();

    const positions = findPositions(vNode._grid, vNode);
    assert.deepEqual(positions, [
      { col: 0, row: 0 },
      { col: 1, row: 0 },
      { col: 0, row: 1 },
      { col: 1, row: 1 }
    ]);
  });

  it('gives the visible part of a clipped element the sides of a DOMRect', () => {
    const vNode = queryFixture(html`
      <div
        style="overflow: hidden; width: 100px; height: 100px; transform: translate(0.3px, 0.7px) scale(1.1)"
      >
        <div id="target" style="width: 333px; height: 333px">Text</div>
      </div>
    `);
    createGrid();
    const expected = axe.commons.math.getIntersectionRect(
      vNode.boundingClientRect,
      vNode.parent.boundingClientRect
    );
    const [rect] = vNode._gridClientRects;
    assert.lengthOf(vNode._gridClientRects, 1);
    for (const side of ['left', 'top', 'right', 'bottom', 'width', 'height']) {
      assert.strictEqual(rect[side], expected[side], side);
    }
  });

  it('adds each line of a wrapped element to its own cells', () => {
    const vNode = queryFixture(html`
      <div style="width: 300px; font-size: 16px; line-height: ${gridSize}px">
        first line first line first line
        <span id="target">target<br />target</span>
      </div>
    `);
    createGrid();
    const { clientRects } = vNode;
    assert.isAbove(clientRects.length, 1);
    for (const { left, top, width, height } of clientRects) {
      const center = { x: left + width / 2, y: top + height / 2 };
      assert.isTrue(vNode._grid.getCellFromPoint(center).includes(vNode));
    }
    const lefts = vNode._flooredEdges.filter((_, i) => i % 4 === 0);
    assert.deepEqual(
      lefts,
      clientRects.map(({ left }) => Math.floor(left))
    );
  });

  it('does not copy the sides of earlier lines for each line', () => {
    const vNode = queryFixture(
      `<div><span id="target">${'line<br />'.repeat(50)}</span></div>`
    );
    const concat = sinon.spy(Array.prototype, 'concat');
    try {
      createGrid();
      const copied = concat.thisValues.filter(
        list => typeof list[0] === 'number'
      );
      assert.lengthOf(copied, 0);
    } finally {
      concat.restore();
    }
    assert.lengthOf(vNode._flooredEdges, vNode.clientRects.length * 4);
  });

  it('is created again after the tree is rebuilt', () => {
    fixtureSetup('<span>Hello world</span>');
    createGrid();
    const tree = axe.utils.getFlattenedTree(document.documentElement);
    createGrid();

    assert.isDefined(tree[0]._grid);
  });

  describe('with a root that is not the body', () => {
    const { getTextElementStack } = axe.commons.dom;

    it('leaves the elements out when their stacking order is unknown', () => {
      const vNode = queryFixture('<div><p id="target">Hello world</p></div>');
      assert.throws(() => createGrid(vNode.actualNode), TypeError);
      assert.isUndefined(vNode._grid);
      assert.deepEqual(getTextElementStack(vNode.actualNode), []);
    });

    it('leaves the elements of shadow trees out as well', () => {
      const vNode = axe.testUtils.queryShadowFixture(
        '<div id="shadow" style="display: contents"></div>',
        '<p id="target">Hello world</p>'
      );
      const host = document.querySelector('#shadow');
      assert.throws(() => createGrid(host), TypeError);
      assert.isUndefined(vNode._grid);
    });

    it('accepts an element without a parent', () => {
      axe.setup();
      const div = document.createElement('div');
      assert.equal(createGrid(div), gridSize);
    });
  });

  it('adds elements a scroll region can bring into view of overflow: hidden', () => {
    const vNode = queryFixture(html`
      <div style="overflow: hidden; height: 100px">
        <div style="overflow: auto; height: 100px">
          <div style="height: 1000px"></div>
          <div id="target">Hello world</div>
        </div>
      </div>
    `);
    createGrid();
    assert.isNotEmpty(findPositions(vNode._grid, vNode));
  });

  describe('stackingOrder', () => {
    it('adds stacking context information', () => {
      fixture = fixtureSetup('<span>Hello world</span>');
      createGrid();
      const vNode = fixture.children[0];
      assert.lengthOf(vNode._stackingOrder, 1);
      // purposefully do not test stackLevel and treeOrder values as they are
      // implementation details that can easily change
      assert.hasAllKeys(vNode._stackingOrder[0], [
        'stackLevel',
        'pseudo',
        'treeOrder',
        'vNode'
      ]);
      assert.typeOf(vNode._stackingOrder[0].stackLevel, 'number');
      assert.typeOf(vNode._stackingOrder[0].treeOrder, 'number');
      assert.isNull(vNode._stackingOrder[0].vNode); // root stack
    });

    // when to use z-index values can be tested though
    it('sets the stack level equal to the z-index of positioned elements', () => {
      const vNode = queryFixture(
        '<div id="target" style="position: absolute; z-index: 100">Hello world</div>'
      );
      createGrid();
      assert.equal(vNode._stackingOrder[0].stackLevel, 100);
    });

    it("ignores z-index on elements that aren't positioned", () => {
      const vNode = queryFixture(
        '<div id="target" style="opacity: 0.2; z-index: 100">Hello world</div>'
      );
      createGrid();
      assert.notEqual(vNode._stackingOrder[0].stackLevel, 100);
    });

    it('uses z-index on children of flex elements', () => {
      const vNode = queryFixture(
        '<div style="display: flex"><div id="target" style="z-index: 100">Hello world</div></div>'
      );
      createGrid();
      assert.equal(vNode._stackingOrder[0].stackLevel, 100);
    });

    it('creates multiple stacking context when they are nested', () => {
      const vNode = queryFixture(html`
        <div style="opacity: 0.2">
          <div style="transform: translate(42px, 18px);">
            <div id="target">Hello world</div>
          </div>
        </div>
      `);
      createGrid();
      assert.lengthOf(vNode._stackingOrder, 2);
    });

    const contextStyles = [
      'translate: 1px',
      'rotate: 1deg',
      'scale: 1.1',
      'backdrop-filter: blur(1px)',
      'contain: layout style',
      'content-visibility: auto',
      'view-transition-name: target',
      'will-change: transform, opacity',
      'will-change: top, filter',
      'will-change: offset-path',
      '-webkit-box-reflect: below',
      'animation: create-grid-fade 1ms both'
    ];
    contextStyles.forEach(style => {
      it(`creates a stacking context for ${style}`, () => {
        const vNode = queryFixture(html`
          <style>
            @keyframes create-grid-fade {
              from {
                opacity: 1;
              }
            }
          </style>
          <div id="target" style="${style}; height: 20px">Hello world</div>
        `);
        createGrid();
        assert.equal(vNode._stackingOrder.at(-1).vNode, vNode);
      });
    });

    it('does not create a stacking context for the animation of a pseudo element', () => {
      const vNode = queryFixture(html`
        <style>
          @keyframes create-grid-fade {
            from {
              opacity: 1;
            }
          }
          #target::before {
            content: 'Before';
            animation: create-grid-fade 1ms both;
          }
        </style>
        <div id="target">Hello world</div>
      `);
      createGrid();
      assert.isNull(vNode._stackingOrder.at(-1).vNode);
    });

    it('asks no element for its animations after listing those of the page', () => {
      queryFixture(html`
        <style>
          @keyframes create-grid-fade {
            from {
              opacity: 1;
            }
          }
          b {
            animation: create-grid-fade 1ms both;
          }
        </style>
        <div id="target"><b>One</b><b>Two</b><b>Three</b></div>
      `);
      const spy = sinon.spy(window.Element.prototype, 'getAnimations');
      createGrid();
      const vNodes = axe.utils.querySelectorAll(axe._tree, 'b');
      const orders = vNodes.map(({ _stackingOrder }) => _stackingOrder);
      const animated = spy.returnValues.filter(({ length }) => length > 0);
      spy.restore();
      assert.deepEqual(
        orders.map(order => order.at(-1).vNode),
        vNodes
      );
      assert.lengthOf(animated, 1);
    });

    it('does not create a stacking context for elements without a box', () => {
      const vNode = queryFixture(html`
        <div
          style="display: contents; translate: 1px; opacity: 0.9; position: relative; will-change: transform"
        >
          <div id="target">Hello world</div>
        </div>
      `);
      createGrid();
      assert.isNull(vNode._stackingOrder.at(-1).vNode);
    });

    ['contain: size style', 'will-change: scroll-position, top'].forEach(
      style => {
        it(`does not create a stacking context for ${style}`, () => {
          const vNode = queryFixture(
            `<div id="target" style="${style}; height: 20px">Hello world</div>`
          );
          createGrid();
          assert.isNull(vNode._stackingOrder.at(-1).vNode);
        });
      }
    );

    it('does not create a stacking context for transforms of inline text', () => {
      const vNode = queryFixture(
        '<span id="target" style="translate: 1px">Hello world</span>'
      );
      createGrid();
      assert.isNull(vNode._stackingOrder.at(-1).vNode);
    });
  });

  describe('hidden elements', () => {
    beforeEach(() => {
      // Ensure the fixture itself is part of the grid, even if its content isn't
      document
        .querySelector('#fixture')
        .setAttribute('style', 'min-height: 10px');
    });

    it('does not add hidden elements', () => {
      fixture = fixtureSetup('<div style="display: none">hidden</div>');
      createGrid();
      const position = findPositions(fixture._grid, fixture.children[0]);
      assert.isEmpty(position);
      assert.isUndefined(fixture.children[0]._grid);
    });

    it('does not add off screen elements', () => {
      fixture = fixtureSetup(
        '<div style="position: fixed; top: -3em">off screen</div>'
      );
      createGrid();
      const position = findPositions(fixture._grid, fixture.children[0]);
      assert.isEmpty(position);
      assert.isUndefined(fixture.children[0]._grid);
    });

    it('does add partially on screen elements', () => {
      fixture = fixtureSetup(
        '<div style="position: absolute; top: -1em; min-height: 2em">off screen</div>'
      );
      createGrid();
      const position = findPositions(fixture._grid, fixture.children[0]);
      assert.deepEqual(position, [
        { col: 0, row: -1 },
        { col: 0, row: 0 }
      ]);
    });
  });

  describe('when scrolled', () => {
    before(() => {
      document.body.setAttribute('style', 'margin: 0');
    });

    after(() => {
      document.body.removeAttribute('style');
    });

    it('adds elements vertically scrolled out of view', () => {
      const gridScroll = 2;
      fixture = fixtureSetup(html`
        <div
          id="scroller"
          style="height: ${gridSize}px; width: ${gridSize}px; overflow: scroll"
        >
          <div style="height: ${gridSize}px">V1</div>
          <div style="height: ${gridSize}px">V2</div>
          <div style="height: ${gridSize}px">V3</div>
          <div style="height: ${gridSize}px">V4</div>
          <div style="height: ${gridSize}px">V5</div>
        </div>
      `);
      const scroller = fixture.children[1];
      scroller.actualNode.scroll(0, gridSize * gridScroll);
      const childElms = scroller.children.filter(
        ({ props }) => props.nodeName === 'div'
      );

      createGrid();
      childElms.forEach((child, index) => {
        assert.isDefined(child._grid, `Expect child ${index} to be defined`);
        const position = findPositions(child._grid, child);
        assert.deepEqual(position, [{ col: 0, row: index - gridScroll }]);
      });
    });

    it('adds elements horizontally scrolled out of view', () => {
      const gridScroll = 2;
      fixture = fixtureSetup(
        html`<div id="scroller" style="width: ${gridSize}px; overflow: scroll">
          <div style="width: ${gridSize * 6}px;">
            <div style="width: ${gridSize}px; float: left;">H1</div>
            <div style="width: ${gridSize}px; float: left;">H2</div>
            <div style="width: ${gridSize}px; float: left;">H3</div>
            <div style="width: ${gridSize}px; float: left;">H4</div>
            <div style="width: ${gridSize}px; float: left;">H5</div>
          </div>
        </div>`
      );
      const scroller = fixture.children[0];
      scroller.actualNode.scroll(gridSize * gridScroll, 0);
      const childElms = scroller.children[0].children.filter(
        ({ props }) => props.nodeName === 'span'
      );

      createGrid();
      childElms.forEach((child, index) => {
        assert.isDefined(child._grid, `Expect child ${index} to be defined`);
        const position = findPositions(child._grid, child);
        assert.deepEqual(position, [{ col: index - gridScroll, row: 0 }]);
      });
    });
  });

  describe('rows and columns before the start of the grid', () => {
    let vNode, grid;

    beforeEach(() => {
      vNode = queryFixture('<div id="target">Hello world</div>');
      createGrid();
      grid = vNode._grid;
    });

    function addAt(col, row) {
      const node = {};
      grid.addNode(
        node,
        new DOMRect(col * gridSize + 10, row * gridSize + 10, 20, 20)
      );
      return node;
    }

    function getCell(col, row) {
      return grid.getCellFromPoint({
        x: col * gridSize + 20,
        y: row * gridSize + 20
      });
    }

    it('does not move the grid for each of them', () => {
      const splice = sinon.spy(Array.prototype, 'splice');
      try {
        addAt(-3000, -80000);
        const moves = splice.args.filter(
          ([start, count]) => start + count === 0
        );
        assert.isBelow(moves.length, 100);
      } finally {
        splice.restore();
      }
    });

    it('keeps each node in its own cell when the grid grows in steps', () => {
      const before = [...getCell(0, 0)];
      const positions = [
        [0, -1],
        [-2, -999],
        [5, -1000],
        [-1001, -2001],
        [3, -2002],
        [-1001, 7],
        [-1002, 0],
        [0, -70000]
      ];
      const nodes = positions.map(position => addAt(...position));

      assert.isAbove(before.length, 0);
      assert.isTrue(getCell(0, 0).every((node, i) => node === before[i]));
      positions.forEach((position, index) => {
        assert.deepEqual(getCell(...position), [nodes[index]]);
      });
      assert.equal(grid.cells._negativeIndex, -70000);
      assert.deepEqual(getCell(1, -30), []);
    });

    it('gives each new row its own cells', () => {
      addAt(0, -2500);
      const rows = grid.cells.slice(0, 2500);
      assert.equal(new Set(rows).size, 2500);
      assert.isTrue(rows.every(Array.isArray));
    });

    it('grows a grid of a scroll region on its own', () => {
      const rootRows = grid.cells.length;
      const scroller = queryFixture(html`
        <div id="target" style="overflow: auto; height: 100px">
          <div style="height: 1000000px"></div>
          <p>Last</p>
        </div>
      `);
      scroller.actualNode.scrollTop = 1e6;
      createGrid();
      const last = scroller.children.find(
        ({ props }) => props.nodeName === 'p'
      );
      const { left, top } = last.boundingClientRect;

      assert.isBelow(scroller._subGrid.cells._negativeIndex, -4000);
      const cell = scroller._subGrid.getCellFromPoint({ x: left, y: top });
      assert.isTrue(cell.includes(last));
      assert.isAtLeast(scroller._grid.cells._negativeIndex, -1);
      assert.isBelow(scroller._grid.cells.length, rootRows + 100);
    });
  });

  describe('subGrids', () => {
    it('sets the .subGrid property', () => {
      fixture = fixtureSetup(html`
        <div style="overflow: scroll; height: 100px;">
          <span style="display: inline-block; height: 300px" id="x">x</span>
        </div>
      `);
      const vOverflow = fixture.children[1];
      assert.isUndefined(vOverflow._subGrid);
      createGrid();
      assert.isDefined(vOverflow._subGrid);
      assert.notEqual(vOverflow._grid, vOverflow._subGrid);
    });

    it('sets the ._grid of children as the subGrid', () => {
      fixture = fixtureSetup(html`
        <div style="overflow: scroll; height: 100px;">
          <span style="display: inline-block; height: 300px" id="x">x</span>
        </div>
      `);
      createGrid();
      const vOverflow = fixture.children[1];
      const vSpan = vOverflow.children[1];
      assert.equal(vOverflow._subGrid, vSpan._grid);
    });

    it('does not add scrollable children to the root grid', () => {
      fixture = fixtureSetup(html`
        <div style="overflow: scroll; height: 100px;">
          <span style="display: inline-block; height: 300px" id="x">x</span>
        </div>
      `);
      createGrid();
      const vSpan = fixture.children[1].children[1];
      const position = findPositions(fixture._grid, vSpan);
      assert.isEmpty(position);
    });

    it('adds scrollable children to the subGrid', () => {
      fixture = fixtureSetup(html`
        <div style="overflow: scroll; height: 100px;">
          <span style="display: inline-block; height: 300px" id="x">x</span>
        </div>
      `);
      createGrid();
      const vOverflow = fixture.children[1];
      const vSpan = vOverflow.children[1];
      const position = findPositions(vOverflow._subGrid, vSpan);
      assert.deepEqual(position, [
        { col: 0, row: 0 },
        { col: 0, row: 1 }
      ]);
    });
  });

  describe('with content-visibility: auto', () => {
    async function setup(size, content = '<div style="height: 300px">x</div>') {
      fixture = fixtureSetup(html`
        <div style="height: 6000px"></div>
        <section
          style="content-visibility: auto; contain-intrinsic-size: 10px ${size}px"
        >
          ${content}
        </section>
      `);
      await new Promise(resolve =>
        requestAnimationFrame(() => requestAnimationFrame(resolve))
      );
      createGrid();
      return fixture.children.find(({ props }) => props.nodeName === 'section');
    }

    it('keeps content that overflows a section that is not rendered out of the root grid', async () => {
      const vSection = await setup(20);
      const vContent = vSection.children.find(
        ({ props }) => props.nodeName === 'div'
      );
      assert.equal(vContent._grid, vSection._subGrid);
      assert.isEmpty(findPositions(fixture._grid, vContent));
    });

    it('does not create a subGrid when the content fits', async () => {
      const vSection = await setup(300);
      assert.isUndefined(vSection._subGrid);
    });

    it('creates a subGrid when only nested content overflows', async () => {
      const vSection = await setup(
        20,
        '<div style="height: 20px"><div style="height: 300px">x</div></div>'
      );
      assert.isTrue(vSection._subGrid.skippedOverflow);
    });

    it('does not create a subGrid when the nested overflow is clipped', async () => {
      const vSection = await setup(
        20,
        '<div style="height: 20px; overflow: auto"><div style="height: 300px">x</div></div>'
      );
      assert.isUndefined(vSection._subGrid);
    });
  });

  const scrollerStyle =
    'overflow: auto; height: 50px; width: 100px; scrollbar-width: none;';
  const absStyle =
    'position: absolute; top: 0; left: 0; width: 20px; height: 20px;';
  const fixedStyle =
    'position: fixed; top: 0; left: 0; width: 20px; height: 20px;';
  const getVNode = id => axe.utils.getNodeFromTree(document.getElementById(id));

  describe('inherited grids', () => {
    it('uses the grid of an ancestor when the parent is not in the grid', () => {
      fixtureSetup(html`
        <div id="scroller" style="${scrollerStyle}">
          <div style="height: 0"><span id="zero-height-child">x</span></div>
          <div style="display: contents">
            <span id="contents-child">x</span>
          </div>
          <div style="height: 200px"></div>
        </div>
      `);
      createGrid();
      const subGrid = getVNode('scroller')._subGrid;
      for (const id of ['zero-height-child', 'contents-child']) {
        assert.isTrue(getVNode(id)._grid === subGrid, `${id} in subgrid`);
      }
    });

    it('adds shadow DOM and slotted descendants to the subgrid of their scroll region', () => {
      fixtureSetup(
        html`
          <div id="scroller" style="${scrollerStyle}">
            <div id="host">
              <template shadowrootmode="open">
                <div>
                  <slot></slot>
                  <p id="shadow-child">x</p>
                </div>
              </template>
              <span id="slotted">x</span>
            </div>
            <div style="height: 200px"></div>
          </div>
        `,
        { shadow: true }
      );
      createGrid();
      const subGrid = getVNode('scroller')._subGrid;
      const shadowChild = axe.utils.getNodeFromTree(
        document
          .getElementById('host')
          .shadowRoot.getElementById('shadow-child')
      );
      assert.isTrue(shadowChild._grid === subGrid, 'shadow child in subgrid');
      assert.isTrue(
        getVNode('slotted')._grid === subGrid,
        'slotted in subgrid'
      );
    });

    it('uses the grid of the DOM parent when the tree is rooted below html', () => {
      const root = document.documentElement;
      root.style.height = '5000px';
      root.style.overflowY = 'scroll';
      const { fixture: fixtureNode } = axe.testUtils;
      fixtureNode.innerHTML = '<span id="child">x</span>';
      axe.testUtils.flatTreeSetup(fixtureNode);
      createGrid();
      const htmlSubGrid = axe.utils.getNodeFromTree(root)._subGrid;
      assert.isDefined(htmlSubGrid);
      assert.isTrue(getVNode('child')._grid === htmlSubGrid);
    });
  });

  describe('absolutely positioned elements', () => {
    it('adds an absolute element to the grid of its containing block', () => {
      fixtureSetup(html`
        <div id="positioned" style="position: relative">
          <div id="scroller" style="${scrollerStyle}">
            <div style="height: 200px">
              <div id="target" style="${absStyle}"></div>
            </div>
          </div>
        </div>
      `);
      createGrid();
      const target = getVNode('target');
      assert.isTrue(
        target._grid === getVNode('positioned')._grid,
        'in containing block grid'
      );
      assert.isEmpty(findPositions(getVNode('scroller')._subGrid, target));
    });

    it('adds the descendants of an absolute element to its containing block, even when the absolute element is not in the grid', () => {
      fixtureSetup(html`
        <div id="positioned" style="position: relative">
          <div style="${scrollerStyle}">
            <div style="height: 200px">
              <div style="position: absolute; top: 0; width: 0; height: 0">
                <span id="child">x</span>
                <div><div id="nested-abs" style="${absStyle}"></div></div>
              </div>
            </div>
          </div>
        </div>
      `);
      createGrid();
      const grid = getVNode('positioned')._grid;
      assert.isTrue(getVNode('child')._grid === grid, 'child');
      assert.isTrue(getVNode('nested-abs')._grid === grid, 'nested absolute');
    });

    it('adds an absolute element to the grid of an ancestor when its containing block is not in the grid', () => {
      fixtureSetup(html`
        <div id="scroller" style="${scrollerStyle}">
          <div style="position: relative; height: 0">
            <div id="target" style="${absStyle}"></div>
          </div>
          <div style="height: 200px"></div>
        </div>
      `);
      createGrid();
      assert.isTrue(
        getVNode('target')._grid === getVNode('scroller')._subGrid,
        'subgrid'
      );
    });

    it('adds an absolute element without a containing block ancestor to the root grid', () => {
      fixture = fixtureSetup(html`
        <div style="${scrollerStyle}">
          <div style="height: 200px">
            <div id="target" style="${absStyle}"></div>
          </div>
        </div>
      `);
      createGrid();
      assert.isTrue(getVNode('target')._grid === fixture._grid, 'root grid');
    });

    it('keeps an absolute element in the subgrid when the scroll region is its containing block', () => {
      fixtureSetup(html`
        <div style="position: relative">
          <div id="scroller" style="position: relative; ${scrollerStyle}">
            <div style="height: 200px">
              <div id="target" style="${absStyle}"></div>
            </div>
          </div>
        </div>
      `);
      createGrid();
      assert.isTrue(
        getVNode('target')._grid === getVNode('scroller')._subGrid,
        'subgrid'
      );
    });

    function setupContainingBlock(style) {
      fixtureSetup(html`
        <div id="positioned" style="position: relative">
          <div id="scroller" style="${scrollerStyle}">
            <div style="height: 200px; ${style}">
              <div id="target" style="${absStyle}"></div>
            </div>
          </div>
        </div>
      `);
      createGrid();
      return getVNode('target')._grid;
    }

    const fixedContainingBlockStyles = [
      'transform: translateZ(0)',
      'translate: 1px',
      'perspective: 100px',
      'contain: paint',
      'contain: layout style',
      'content-visibility: auto',
      'will-change: opacity, transform'
    ];

    [...fixedContainingBlockStyles, 'will-change: position'].forEach(style => {
      it(`treats an element with ${style} as a containing block`, () => {
        const grid = setupContainingBlock(style);
        assert.isTrue(grid === getVNode('scroller')._subGrid, 'subgrid');
      });
    });

    ['opacity: 0.5', 'contain: size', 'will-change: opacity'].forEach(style => {
      it(`does not treat an element with ${style} as a containing block`, () => {
        const grid = setupContainingBlock(style);
        assert.isTrue(grid === getVNode('positioned')._grid, 'outer grid');
      });
    });

    it('adds a scroll region inside an absolute element to the grid of its containing block', () => {
      fixtureSetup(html`
        <div id="positioned" style="position: relative">
          <div style="${scrollerStyle}">
            <div style="height: 200px">
              <div style="${absStyle}">
                <div id="inner-scroller" style="overflow: auto; height: 20px">
                  <div style="height: 100px"></div>
                </div>
              </div>
            </div>
          </div>
        </div>
      `);
      createGrid();
      const { container } = getVNode('inner-scroller')._subGrid;
      assert.isTrue(
        container._grid === getVNode('positioned')._grid,
        'subgrid container in containing block grid'
      );
    });

    it('finds the containing block of an absolute element across a shadow boundary', () => {
      fixtureSetup(
        html`
          <div id="positioned" style="position: relative">
            <div style="${scrollerStyle}">
              <div id="host">
                <template shadowrootmode="open">
                  <div id="target" style="${absStyle}"></div>
                </template>
              </div>
              <div style="height: 200px"></div>
            </div>
          </div>
        `,
        { shadow: true }
      );
      createGrid();
      const target = axe.utils.getNodeFromTree(
        document.getElementById('host').shadowRoot.getElementById('target')
      );
      assert.isTrue(
        target._grid === getVNode('positioned')._grid,
        'in containing block grid'
      );
    });

    it('keeps position: relative elements in the subgrid', () => {
      fixtureSetup(html`
        <div style="position: relative">
          <div id="scroller" style="${scrollerStyle}">
            <div style="height: 200px">
              <div id="relative" style="position: relative">x</div>
            </div>
          </div>
        </div>
      `);
      createGrid();
      assert.isTrue(
        getVNode('relative')._grid === getVNode('scroller')._subGrid,
        'subgrid'
      );
    });

    it('adds a fixed element and its descendants to the grid', () => {
      fixture = fixtureSetup(html`
        <div style="position: relative; ${scrollerStyle}">
          <div style="height: 200px">
            <div id="target" style="${fixedStyle}">
              <span id="child">x</span>
            </div>
          </div>
        </div>
      `);
      createGrid();
      assert.isTrue(getVNode('target')._grid === fixture._grid, 'target');
      assert.isTrue(getVNode('child')._grid === fixture._grid, 'child');
    });

    it('adds a fixed element to the subgrid of a scrolling html element', () => {
      const root = document.documentElement;
      root.style.overflowY = 'scroll';
      fixtureSetup(html`
        <div style="${scrollerStyle}">
          <div style="height: 200px">
            <div id="target" style="${fixedStyle}"></div>
          </div>
        </div>
        <div style="height: 5000px"></div>
      `);
      createGrid();
      const htmlSubGrid = axe.utils.getNodeFromTree(root)._subGrid;
      assert.isDefined(htmlSubGrid);
      assert.isTrue(getVNode('target')._grid === htmlSubGrid);
    });

    fixedContainingBlockStyles.forEach(style => {
      it(`adds a fixed element to the grid of an ancestor with ${style}`, () => {
        fixtureSetup(html`
          <div id="scroller" style="${scrollerStyle}">
            <div style="height: 200px; ${style}">
              <div style="${scrollerStyle}">
                <div style="height: 200px">
                  <div id="target" style="${fixedStyle}"></div>
                </div>
              </div>
            </div>
          </div>
        `);
        createGrid();
        assert.isTrue(
          getVNode('target')._grid === getVNode('scroller')._subGrid,
          'subgrid'
        );
      });
    });
  });

  describe('with hidden elements', () => {
    it('does not add the elements inside', () => {
      fixtureSetup(html`
        <div id="hidden" style="display: none"><p id="inside">Text</p></div>
        <div style="visibility: hidden">
          <p id="visible" style="visibility: visible">Text</p>
        </div>
      `);
      createGrid();
      assert.isUndefined(getVNode('hidden')._grid);
      assert.isUndefined(getVNode('inside')._grid);
      assert.isDefined(getVNode('visible')._grid);
    });

    it('does not add the elements deeper inside, unless they have a visible parent', () => {
      fixtureSetup(html`
        <div style="content-visibility: hidden">
          <section>
            <p id="first">Text</p>
            <p id="second">Text</p>
          </section>
        </div>
        <section>
          <p id="third">Text</p>
          <p id="fourth">Text</p>
        </section>
      `);
      createGrid();
      assert.isUndefined(getVNode('first')._grid);
      assert.isUndefined(getVNode('second')._grid);
      assert.isDefined(getVNode('third')._grid);
      assert.isDefined(getVNode('fourth')._grid);
    });

    it('adds the area of a visible image', () => {
      fixtureSetup(html`
        <img usemap="#map" alt="" width="50" height="50" />
        <map name="map" style="display: none">
          <area id="target" href="#" alt="Text" coords="0,0,50,50" />
        </map>
      `);
      createGrid();
      assert.isTrue(axe.commons.dom.isVisibleOnScreen(getVNode('target')));
    });
  });

  it('keeps the boundaries of the grid as a DOMRect', () => {
    fixtureSetup(html`
      <p id="target">Text</p>
      <p style="position: absolute; left: 2000px; top: 3000px">Text</p>
    `);
    createGrid();
    const grid = getVNode('target')._grid;
    assert.include(Object.keys(grid), 'boundaries');
    const { boundaries } = grid;
    assert.instanceOf(boundaries, DOMRect);
    assert.isAtLeast(boundaries.right, Math.floor(2000 / gridSize));
    assert.isAtLeast(boundaries.bottom, Math.floor(3000 / gridSize));
  });

  it('has no boundaries before nodes are added', () => {
    const vNode = queryFixture(html`
      <div id="target" style="overflow: auto; height: 20px">
        <div style="height: 100px"></div>
      </div>
    `);
    createGrid();
    const Grid = vNode._grid.constructor;
    assert.isUndefined(new Grid().boundaries);
  });

  describe('getCells', () => {
    let vNode;
    let grid;

    beforeEach(() => {
      vNode = queryFixture('<div id="target">Hello world</div>');
      createGrid();
      const Grid = vNode._grid.constructor;
      grid = new Grid();
    });

    it('returns all cells of the area by row', () => {
      grid.addNode(vNode, new DOMRect(gridSize, 0, 1, 1));
      const area = { left: 0, top: 0, right: 1, bottom: 1 };
      assert.deepEqual(grid.getCells(area), [[], [vNode], [], []]);
      assert.deepEqual(grid.getCells({ ...area, right: 0 }), [[], []]);
    });

    it('finds the same cells after looking before the start of the page', () => {
      grid.addNode(vNode, new DOMRect(0, 0, 1, 1));
      const area = { left: -1, top: -2, right: 0, bottom: 0 };
      const cells = grid.getCells(area);
      assert.lengthOf(cells, 6);
      assert.deepEqual(cells.at(-1), [vNode]);
      assert.deepEqual(grid.getCellFromPoint({ x: 0, y: 0 }), [vNode]);
      assert.equal(grid.boundaries.top, -2);
    });

    it('looks at the same cells as loopGridPosition', () => {
      grid.addNode(vNode, new DOMRect(-gridSize, 0, gridSize * 2, 1));
      const area = { left: -2, top: -1, right: 2, bottom: 1 };
      const looped = [];
      grid.loopGridPosition(area, cell => looped.push(cell));
      const cells = grid.getCells(area);
      assert.lengthOf(cells, looped.length);
      cells.forEach((cell, index) => assert.equal(cell, looped[index]));
    });
  });
});
