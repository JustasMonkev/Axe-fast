describe('button-has-visible-text', () => {
  const fixture = document.getElementById('fixture');
  const checkSetup = axe.testUtils.checkSetup;
  const checkContext = axe.testUtils.MockCheckContext();

  afterEach(() => {
    fixture.innerHTML = '';
    checkContext.reset();
  });

  it('should return false if button element is empty', () => {
    const checkArgs = checkSetup('<button></button>', 'button');

    assert.isFalse(
      axe.testUtils
        .getCheckEvaluate('button-has-visible-text')
        .apply(checkContext, checkArgs)
    );
  });

  it('should return true if CSS adds text to an empty button', () => {
    const checkArgs = checkSetup(
      '<style>#target::before { content: "Name" }</style><button id="target"></button>'
    );

    assert.isTrue(
      axe.testUtils
        .getCheckEvaluate('button-has-visible-text')
        .apply(checkContext, checkArgs)
    );
  });

  ['?', 'U', '4', '\\61'].forEach(content => {
    it(`should return undefined if CSS only adds "${content}"`, () => {
      const checkArgs = checkSetup(
        `<style>#target::before { content: "${content}" }</style><button id="target"></button>`
      );

      assert.isUndefined(
        axe.testUtils
          .getCheckEvaluate('button-has-visible-text')
          .apply(checkContext, checkArgs)
      );
      assert.deepEqual(checkContext._data, { messageKey: 'cssSymbol' });
    });
  });

  ['\\e900', '\\200b', '\\ad', '\\2060', '\\200e', '\\feff', '\\2003'].forEach(
    content => {
      it(`should return false if CSS only adds "${content}"`, () => {
        const checkArgs = checkSetup(
          `<style>#target::before { content: "${content}" }</style><button id="target"></button>`
        );

        assert.isFalse(
          axe.testUtils
            .getCheckEvaluate('button-has-visible-text')
            .apply(checkContext, checkArgs)
        );
      });
    }
  );

  it('should return true if a button element has text', () => {
    const checkArgs = checkSetup('<button>Name</button>', 'button');

    assert.isTrue(
      axe.testUtils
        .getCheckEvaluate('button-has-visible-text')
        .apply(checkContext, checkArgs)
    );
  });

  it('should return true if ARIA button has text', () => {
    const checkArgs = checkSetup(
      '<div role="button">Text</div>',
      '[role=button]'
    );

    assert.isTrue(
      axe.testUtils
        .getCheckEvaluate('button-has-visible-text')
        .apply(checkContext, checkArgs)
    );
  });

  it('should return false if ARIA button has no text', () => {
    const checkArgs = checkSetup('<div role="button"></div>', '[role=button]');

    assert.isFalse(
      axe.testUtils
        .getCheckEvaluate('button-has-visible-text')
        .apply(checkContext, checkArgs)
    );
  });

  it('should use the noAltText message if there are images without alt text', () => {
    for (const img of ['<img alt="">', '<span><img></span>']) {
      const params = checkSetup(`<button id="target">${img}</button>`);
      assert.isFalse(
        axe.testUtils
          .getCheckEvaluate('button-has-visible-text')
          .apply(checkContext, params)
      );
      assert.deepEqual(checkContext._data, { messageKey: 'noAltText' });
    }
  });

  it('should use the default message if there are no images for screen readers', () => {
    for (const content of ['', '<i></i>', '<img aria-hidden="true">']) {
      const params = checkSetup(`<button id="target">${content}</button>`);
      assert.isFalse(
        axe.testUtils
          .getCheckEvaluate('button-has-visible-text')
          .apply(checkContext, params)
      );
      assert.isNull(checkContext._data);
    }
  });

  it('should not set data if there is text next to an image', () => {
    const params = checkSetup('<button id="target"><img alt="">Hi</button>');
    assert.isTrue(
      axe.testUtils
        .getCheckEvaluate('button-has-visible-text')
        .apply(checkContext, params)
    );
    assert.isNull(checkContext._data);
  });

  describe('SerialVirtualNode', () => {
    it('should return incomplete if no children are passed', () => {
      const node = new axe.SerialVirtualNode({
        nodeName: 'button'
      });

      assert.isUndefined(
        axe.testUtils.getCheckEvaluate('button-has-visible-text')(
          null,
          {},
          node
        )
      );
    });

    it('should return false if button element is empty', () => {
      const node = new axe.SerialVirtualNode({
        nodeName: 'button'
      });
      node.children = [];

      assert.isFalse(
        axe.testUtils.getCheckEvaluate('button-has-visible-text')(
          null,
          {},
          node
        )
      );
    });

    it('should return true if a button element has text', () => {
      const node = new axe.SerialVirtualNode({
        nodeName: 'button'
      });
      const child = new axe.SerialVirtualNode({
        nodeName: '#text',
        nodeType: 3,
        nodeValue: 'Text'
      });
      node.children = [child];

      assert.isTrue(
        axe.testUtils.getCheckEvaluate('button-has-visible-text')(
          null,
          {},
          node
        )
      );
    });
  });

  it('should return false if the button only has empty labels', () => {
    [
      '<label for="target"></label><button id="target">Name</button>',
      '<label><button id="target">Name</button></label>'
    ].forEach(content => {
      assert.isFalse(
        axe.testUtils
          .getCheckEvaluate('button-has-visible-text')
          .apply(checkContext, checkSetup(content))
      );
      assert.deepEqual(checkContext._data, { messageKey: 'emptyLabel' });
    });
  });
});
