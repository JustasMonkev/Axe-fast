// This method is mostly tested through color-contrast integrations
describe('visually-sort', () => {
  const html = axe.testUtils.html;

  const fixture = document.querySelector('#fixture');
  const visuallySort = axe.commons.dom.visuallySort;
  const queryDom = axe.commons.dom.queryDom;
  let root;

  beforeEach(() => {
    fixture.innerHTML = html`
      <header
        id="1"
        style="position: absolute; z-index: 999; height: 50px; width: 100%;"
      >
        <div id="2" style="display: flex; position: relative; height: 50px;">
          <div
            id="3"
            style="position: relative; height: 50px; width: 100%;"
          ></div>
        </div>
      </header>
      <div
        id="4"
        style="position: absolute; z-index: 10; height: 50px; width: 100%;"
      >
        <div id="5" style="position: absolute; transform: translate(0, -50%);">
          <div id="6">
            <div id="7" style="float: left">Text</div>
            <div id="8">Text</div>
            <span id="9">Text</span>
            <div id="10">Text</div>
            <div id="shadow-host"></div>
          </div>
        </div>
      </div>
    `;
    const shadowRoot = fixture
      .querySelector('#shadow-host')
      .attachShadow({ mode: 'open' });
    shadowRoot.innerHTML = '<div id="shadow-child">Text</div>';
    root = axe.setup(fixture);
  });

  /*
    Array.sort() return meanings:

    compareFn(a, b) | return value sort order
    ----------------|-----------------------
    > 0             | sort a after b, e.g. [b, a]
    < 0             | sort a before b, e.g. [a, b]
    === 0           | keep original order of a and b
  */

  it('sorts a higher stack before a lower stack', () => {
    const vNodeA = queryDom(root, '#1')[0];
    const vNodeB = queryDom(root, '#4')[0];

    assert.isBelow(visuallySort(vNodeA, vNodeB), 0);
  });

  it('sorts a lower stack after a higher stack', () => {
    const vNodeA = queryDom(root, '#4')[0];
    const vNodeB = queryDom(root, '#1')[0];

    assert.isAbove(visuallySort(vNodeA, vNodeB), 0);
  });

  it('sorts a child stack before a parent stack', () => {
    const vNodeA = queryDom(root, '#6')[0];
    const vNodeB = queryDom(root, '#4')[0];

    assert.isBelow(visuallySort(vNodeA, vNodeB), 0);
  });

  it('sorts a parent stack after a child stack', () => {
    const vNodeA = queryDom(root, '#4')[0];
    const vNodeB = queryDom(root, '#6')[0];

    assert.isAbove(visuallySort(vNodeA, vNodeB), 0);
  });

  it('sorts a child of a higher stack before a child of a lower stack', () => {
    const vNodeA = queryDom(root, '#3')[0];
    const vNodeB = queryDom(root, '#7')[0];

    assert.isBelow(visuallySort(vNodeA, vNodeB), 0);
  });

  it('sorts a child of a lower stack after a child of a higher stack', () => {
    const vNodeA = queryDom(root, '#7')[0];
    const vNodeB = queryDom(root, '#3')[0];

    assert.isAbove(visuallySort(vNodeA, vNodeB), 0);
  });

  it('sorts elements by tree order when in the same stack', () => {
    const vNodeA = queryDom(root, '#8')[0];
    const vNodeB = queryDom(root, '#10')[0];

    assert.isAbove(visuallySort(vNodeA, vNodeB), 0);
  });

  it('sorts floated elements before other elements of the same stack', () => {
    const vNodeA = queryDom(root, '#7')[0];
    const vNodeB = queryDom(root, '#8')[0];

    assert.isBelow(visuallySort(vNodeA, vNodeB), 0);
  });

  it('sorts shadow DOM elements by tree order when in the same stack', () => {
    const vNodeA = queryDom(root, '#8')[0];
    const vNodeB = queryDom(root, '#shadow-host')[0].children[0];

    assert.isAbove(visuallySort(vNodeA, vNodeB), 0);
  });

  it('sorts shadow DOM elements when a form is named "host"', () => {
    const vNodeA = queryDom(root, '#8')[0];
    const vNodeB = queryDom(root, '#shadow-host')[0].children[0];
    visuallySort(vNodeA, queryDom(root, '#10')[0]);
    const form = document.createElement('form');
    form.name = 'host';
    fixture.appendChild(form);
    assert.equal(document.host, form);

    const { getRootNode } = Node.prototype;
    let calls = 0;
    const stub = sinon.stub(Node.prototype, 'getRootNode').callsFake(function (
      ...args
    ) {
      if (++calls > 100) {
        throw new Error('Endless loop');
      }
      return getRootNode.apply(this, args);
    });
    try {
      assert.isAbove(visuallySort(vNodeA, vNodeB), 0);
      assert.isBelow(visuallySort(vNodeB, vNodeA), 0);
    } finally {
      stub.restore();
    }
  });

  it('sorts a negative z-index between its stacking context and the other content', () => {
    fixture.innerHTML = html`
      <section id="context" style="isolation: isolate">
        <div id="negative" style="position: relative; z-index: -1">Text</div>
        <div id="content">Text</div>
      </section>
    `;
    axe.teardown();
    root = axe.setup(fixture);
    const [context, negative, content] = [
      '#context',
      '#negative',
      '#content'
    ].map(selector => queryDom(root, selector)[0]);

    assert.isAbove(visuallySort(context, negative), 0);
    assert.isBelow(visuallySort(negative, context), 0);
    assert.isAbove(visuallySort(negative, content), 0);
    assert.isBelow(visuallySort(content, negative), 0);
  });

  it('sorts the elements of an SVG in DOM order, whatever their display', () => {
    const target = axe.testUtils.queryFixture(html`
      <div id="target">
        <svg>
          <rect width="90" height="40" />
          <g><text x="10" y="20">Text</text></g>
        </svg>
      </div>
    `);
    const [rect, group, text] = ['rect', 'g', 'text'].map(
      name => axe.utils.querySelectorAll(target, name)[0]
    );
    assert.isBelow(visuallySort(text, group), 0);
    assert.isBelow(visuallySort(group, rect), 0);
    assert.isBelow(visuallySort(text, rect), 0);
    assert.isAbove(visuallySort(rect, text), 0);
  });

  it('sorts a node and its ancestors like their stacking orders do', () => {
    fixture.innerHTML = html`
      <section id="context" style="isolation: isolate">
        <div id="float" style="float: left"><b id="floated">Text</b></div>
        <div id="parent" style="background: #fff">
          <p id="behind" style="position: relative; z-index: -1">
            <b id="behind-text">Text</b>
          </p>
          <p style="display: contents"><b id="contents-text">Text</b></p>
          <p style="position: relative; z-index: 5">
            <b id="above-text">Text</b>
          </p>
        </div>
      </section>
    `;
    axe.teardown();
    root = axe.setup(fixture);
    [
      ['#floated', '#float'],
      ['#floated', '#context'],
      ['#parent', '#behind'],
      ['#parent', '#behind-text'],
      ['#behind-text', '#behind'],
      ['#behind-text', '#context'],
      ['#contents-text', '#parent'],
      ['#above-text', '#parent'],
      ['#above-text', '#context']
    ].forEach(([above, below]) => {
      const vNodeA = queryDom(root, above)[0];
      const vNodeB = queryDom(root, below)[0];
      assert.isBelow(visuallySort(vNodeA, vNodeB), 0, `${above}, ${below}`);
      assert.isAbove(visuallySort(vNodeB, vNodeA), 0, `${below}, ${above}`);
    });
  });
});
