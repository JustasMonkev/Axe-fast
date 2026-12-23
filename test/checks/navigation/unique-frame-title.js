describe('unique-frame-title', () => {
  const checkContext = axe.testUtils.MockCheckContext();
  const queryFixture = axe.testUtils.queryFixture;

  afterEach(() => {
    checkContext.reset();
  });

  it('should log title to data and return true', () => {
    const vNode = queryFixture('<iframe id="target" title="bananas"></iframe>');
    assert.isTrue(
      axe.testUtils
        .getCheckEvaluate('unique-frame-title')
        .call(checkContext, null, {}, vNode)
    );
    assert.deepEqual(checkContext._data, { name: 'bananas', url: null });
  });

  it('should convert text to lower case', () => {
    const vNode = queryFixture(
      '<iframe id="target" title="\t  app\t \n \rle  "></iframe>'
    );
    axe.testUtils
      .getCheckEvaluate('unique-frame-title')
      .call(checkContext, null, {}, vNode);
    assert.deepEqual(checkContext._data, { name: 'app le', url: null });
  });

  it('should take out space differences', () => {
    const vNode = queryFixture('<iframe id="target" title="APPLE"></iframe>');
    axe.testUtils
      .getCheckEvaluate('unique-frame-title')
      .call(checkContext, null, {}, vNode);
    assert.deepEqual(checkContext._data, { name: 'apple', url: null });
  });

  it('should use the accessible name', () => {
    const vNode = queryFixture(
      '<iframe id="target" title="bananas" aria-label="Apples"></iframe>'
    );
    axe.testUtils
      .getCheckEvaluate('unique-frame-title')
      .call(checkContext, null, {}, vNode);
    assert.equal(checkContext._data.name, 'apples');
  });

  it('should log the resolved url', () => {
    const vNode = queryFixture(
      '<iframe id="target" title="bananas" src="/integration/../foo.html"></iframe>'
    );
    axe.testUtils
      .getCheckEvaluate('unique-frame-title')
      .call(checkContext, null, {}, vNode);
    assert.equal(checkContext._data.url, `${window.location.origin}/foo.html`);
  });

  [
    'src=""',
    'src="about:blank"',
    'src="javascript:false"',
    'src="/foo.html" srcdoc="foo"'
  ].forEach(attrs => {
    it(`should not log a url for ${attrs}`, () => {
      const vNode = queryFixture(
        `<iframe id="target" title="bananas" ${attrs}></iframe>`
      );
      axe.testUtils
        .getCheckEvaluate('unique-frame-title')
        .call(checkContext, null, {}, vNode);
      assert.isNull(checkContext._data.url);
    });
  });
});
