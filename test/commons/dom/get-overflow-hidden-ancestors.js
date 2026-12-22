describe('dom.getOverflowHiddenAncestors', () => {
  const html = axe.testUtils.html;
  const { getOverflowHiddenAncestors } = axe.commons.dom;
  const { queryFixture, flatTreeSetup } = axe.testUtils;

  afterEach(() => {
    document.body.removeAttribute('style');
    document.documentElement.removeAttribute('style');
  });

  function ids(vNodes) {
    return vNodes.map(vNode => vNode.props.id);
  }

  it('returns parent node', () => {
    const vNode = queryFixture(html`
      <div style="overflow: hidden">
        <div id="target"></div>
      </div>
    `);

    const actual = getOverflowHiddenAncestors(vNode);
    assert.deepEqual(actual, [vNode.parent]);
  });

  it('returns ancestor node', () => {
    const vNode = queryFixture(html`
      <div style="overflow: hidden">
        <div>
          <div id="target"></div>
        </div>
      </div>
    `);

    const actual = getOverflowHiddenAncestors(vNode);
    assert.deepEqual(actual, [vNode.parent.parent]);
  });

  it('returns itself', () => {
    const vNode = queryFixture(
      html`<div id="target" style="overflow: hidden"></div>`
    );

    const actual = getOverflowHiddenAncestors(vNode);
    assert.deepEqual(actual, [vNode]);
  });

  it('returns all nodes with overflow:hidden', () => {
    const vNode = queryFixture(html`
      <div id="1" style="overflow: hidden">
        <div>
          <div>
            <div id="2" style="overflow: hidden">
              <div id="target" style="overflow: hidden"></div>
            </div>
          </div>
        </div>
      </div>
    `);
    const actual = getOverflowHiddenAncestors(vNode);
    assert.deepEqual(ids(actual), ['target', '2', '1']);
  });

  it('ignores other overflow types', () => {
    const vNode = queryFixture(html`
      <div id="1" style="overflow: visible">
        <div>
          <div>
            <div id="2" style="overflow: hidden">
              <div id="target" style="overflow: auto"></div>
            </div>
          </div>
        </div>
      </div>
    `);
    const actual = getOverflowHiddenAncestors(vNode);
    assert.deepEqual(ids(actual), ['2']);
  });

  it('ignores nodes that an absolute ancestor breaks out of', () => {
    const vNode = queryFixture(html`
      <div id="1" style="overflow: hidden; position: relative">
        <div id="2" style="overflow: hidden">
          <div id="3" style="overflow: hidden; position: absolute">
            <div id="target"></div>
          </div>
        </div>
      </div>
    `);
    const actual = getOverflowHiddenAncestors(vNode);
    assert.deepEqual(ids(actual), ['3', '1']);
  });

  it('ignores nodes that a fixed ancestor breaks out of', () => {
    const vNode = queryFixture(html`
      <div id="1" style="overflow: hidden; position: relative">
        <div style="position: fixed">
          <div id="target"></div>
        </div>
      </div>
    `);
    assert.deepEqual(getOverflowHiddenAncestors(vNode), []);
  });

  it('ignores body if its overflow applies to the viewport', () => {
    document.body.style.overflow = 'hidden';
    const vNode = queryFixture(html`<div id="target"></div>`);
    assert.deepEqual(getOverflowHiddenAncestors(vNode), []);
  });

  it('ignores body if the tree starts at body', () => {
    document.body.style.overflow = 'hidden';
    const [vNode] = flatTreeSetup(document.body);
    assert.deepEqual(getOverflowHiddenAncestors(vNode), []);
  });

  it('ignores html', () => {
    document.documentElement.style.overflow = 'hidden';
    const vNode = queryFixture(html`<div id="target"></div>`);
    assert.deepEqual(getOverflowHiddenAncestors(vNode), []);
  });

  it('returns body if the overflow of html applies to the viewport', () => {
    document.documentElement.style.overflow = 'auto';
    document.body.style.overflow = 'hidden';
    const vNode = queryFixture(html`<div id="target"></div>`);
    const actual = getOverflowHiddenAncestors(vNode);
    assert.deepEqual(
      actual.map(({ props }) => props.nodeName),
      ['body']
    );
  });

  it('returns body if containment keeps its overflow from the viewport', () => {
    document.body.style.overflow = 'hidden';
    document.body.style.contain = 'layout';
    const vNode = queryFixture(html`<div id="target"></div>`);
    const actual = getOverflowHiddenAncestors(vNode);
    assert.deepEqual(
      actual.map(({ props }) => props.nodeName),
      ['body']
    );
  });
});
