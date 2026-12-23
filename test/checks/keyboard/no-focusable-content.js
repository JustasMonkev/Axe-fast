describe('no-focusable-content tests', () => {
  const html = axe.testUtils.html;
  const queryFixture = axe.testUtils.queryFixture;
  const queryShadowFixture = axe.testUtils.queryShadowFixture;
  const noFocusableContent = axe.testUtils.getCheckEvaluate(
    'no-focusable-content'
  );
  const checkSetup = axe.testUtils.checkSetup;
  const check = checks['no-focusable-content'];
  const checkContext = new axe.testUtils.MockCheckContext();

  afterEach(() => {
    checkContext.reset();
  });

  it('should return true if element has no focusable content', () => {
    const vNode = queryFixture(
      '<button id="target"><span>Hello</span></button>'
    );
    assert.isTrue(noFocusableContent(null, null, vNode));
  });

  it('should return true if element is empty', () => {
    const vNode = queryFixture('<button id="target"></button>');
    assert.isTrue(noFocusableContent(null, null, vNode));
  });

  it('should return true if element only has text content', () => {
    const vNode = queryFixture('<button id="target">Hello</button>');
    assert.isTrue(noFocusableContent(null, null, vNode));
  });

  it('should return false if element has content which is focusable (tabindex=0) and does not have a widget role', () => {
    const params = checkSetup(
      '<button id="target"><span tabindex="0">Hello</span></button>'
    );

    assert.isFalse(noFocusableContent.apply(checkContext, params));
    assert.deepEqual(checkContext._data, null);
    assert.deepEqual(checkContext._relatedNodes, [params[2].children[0]]);
  });

  it('should return false if element has content which is natively focusable and does not have a widget role', () => {
    const params = checkSetup(
      '<button id="target"><details>Hello</details></button>'
    );

    assert.isFalse(noFocusableContent.apply(checkContext, params));
    assert.deepEqual(checkContext._data, null);
    assert.deepEqual(checkContext._relatedNodes, [params[2].children[0]]);
  });

  it('should return true if element has content which has negative tabindex and non-widget role', () => {
    const vNode = queryFixture(
      '<button id="target"><span tabindex="-1">Hello</span></button>'
    );
    assert.isTrue(noFocusableContent(null, null, vNode));
  });

  it('should return false if element has content which has negative tabindex and an explicit widget role', () => {
    const params = checkSetup(
      '<button id="target"><span role="link" tabindex="-1">Hello</span></button>'
    );

    assert.isFalse(check.evaluate.apply(checkContext, params));
    assert.deepEqual(checkContext._data, { messageKey: 'notHidden' });
    assert.deepEqual(checkContext._relatedNodes, [params[2].children[0]]);
  });

  it('should return false if element has content which is natively focusable and has a widget role', () => {
    const params = checkSetup(
      '<button id="target"><a href="foo.html">Hello</a></button>'
    );

    assert.isFalse(noFocusableContent.apply(checkContext, params));
    assert.deepEqual(checkContext._data, null);
    assert.deepEqual(checkContext._relatedNodes, [params[2].children[0]]);
  });

  it('should add each focusable child as related nodes', () => {
    const params = checkSetup(
      '<button id="target"><input type="checkbox"><a href="foo.html">Hello</a></button>'
    );

    assert.isFalse(noFocusableContent.apply(checkContext, params));
    assert.deepEqual(checkContext._data, null);
    assert.deepEqual(checkContext._relatedNodes, [
      params[2].children[0],
      params[2].children[1]
    ]);
  });

  it('should return false if element has natively focusable widget role content with negative tabindex', () => {
    const params = checkSetup(
      '<button id="target"><a href="foo.html" tabindex="-1">Hello</a></button>'
    );
    assert.isFalse(check.evaluate.apply(checkContext, params));
    assert.deepEqual(checkContext._data, { messageKey: 'notHidden' });
    assert.deepEqual(checkContext._relatedNodes, [params[2].children[0]]);
  });

  it('should return true if element has content which is natively focusable and has a widget role but is disabled', () => {
    const vNode = queryFixture(
      '<button id="target"><input value="hello" disabled></button>'
    );
    assert.isTrue(noFocusableContent(null, null, vNode));
  });

  it('should return false if "disabled" is specified on an element which doesn\'t allow it', () => {
    const params = checkSetup(
      '<button id="target"><a href="foo.html" disabled>Hello</a></button>'
    );
    assert.isFalse(noFocusableContent.apply(checkContext, params));
  });

  it('should return true on span with negative tabindex (focusable, does not have a widget role)', () => {
    const vNode = queryFixture(html`
      <span id="target" role="text">
        some text
        <span tabIndex="-1">JavaScript is able to focus this</span>
      </span>
    `);
    assert.isTrue(noFocusableContent(null, null, vNode));
  });

  it('should return true on aria-hidden span with negative tabindex (focusable, does not have a widget role)', () => {
    const vNode = queryFixture(html`
      <span id="target" role="text">
        some text
        <span tabIndex="-1" aria-hidden="true"
          >JavaScript is able to focus this</span
        >
      </span>
    `);
    assert.isTrue(noFocusableContent(null, null, vNode));
  });

  it('should return false on nested span with tabindex=0 (focusable, does not have a widget role)', () => {
    const vNode = queryFixture(html`
      <span id="target" role="text">
        some text
        <span tabIndex="0">anyone is able to focus this</span>
      </span>
    `);
    assert.isFalse(noFocusableContent(null, null, vNode));
  });

  it('should return false on span with tabindex=0 in shadow DOM', () => {
    const vNode = queryShadowFixture(
      '<div id="shadow"></div>',
      '<button id="target"><span tabindex="0">Hello</span></button>'
    );
    assert.isFalse(noFocusableContent(null, null, vNode));
  });

  it('should return true on span with negative tabindex in shadow DOM', () => {
    const vNode = queryShadowFixture(
      '<div id="shadow"></div>',
      '<button id="target"><span tabindex="-1">Hello</span></button>'
    );
    assert.isTrue(noFocusableContent(null, null, vNode));
  });

  it('should return true if the focusable content is an action of the element', () => {
    const vNode = queryFixture(html`
      <div id="target" role="option" aria-actions="up more">
        Option
        <span><button id="up" tabindex="-1">Up</button></span>
        <div id="more" role="menu">
          <div role="menuitem" tabindex="-1">Remove</div>
        </div>
      </div>
    `);
    assert.isTrue(noFocusableContent.call(checkContext, null, null, vNode));
  });

  it('should return false if some focusable content is not an action of the element', () => {
    const params = checkSetup(html`
      <div id="target" role="option" aria-actions="up">
        <button id="up">Up</button><button id="down">Down</button>
      </div>
      <div role="option" aria-actions="down"></div>
    `);
    assert.isFalse(noFocusableContent.apply(checkContext, params));
    const down = axe.utils.querySelectorAll(axe._tree, '#down')[0];
    assert.deepEqual(checkContext._relatedNodes, [down]);
  });

  it('should return false if an action of the element is not a control', () => {
    const params = checkSetup(html`
      <div id="target" role="option" aria-actions="actions">
        <div id="actions"><button id="up">Up</button></div>
      </div>
    `);
    assert.isFalse(noFocusableContent.apply(checkContext, params));
    const up = axe.utils.querySelectorAll(axe._tree, '#up')[0];
    assert.deepEqual(checkContext._relatedNodes, [up]);
  });

  it('should return false if the element with an action has role=text', () => {
    const params = checkSetup(html`
      <p id="target" role="text" aria-actions="edit">
        Text <button id="edit">Edit</button>
      </p>
    `);
    assert.isFalse(noFocusableContent.apply(checkContext, params));
  });

  it('should ignore aria-actions on an element without a DOM node', () => {
    const vNode = new axe.SerialVirtualNode({
      nodeName: 'div',
      attributes: { role: 'option', 'aria-actions': 'up' }
    });
    const child = new axe.SerialVirtualNode({ nodeName: 'button' });
    child.children = [];
    vNode.children = [child];
    assert.isFalse(noFocusableContent.call(checkContext, null, null, vNode));
  });
});
