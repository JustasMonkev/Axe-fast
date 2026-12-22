describe('non-empty-title', () => {
  const fixture = document.getElementById('fixture');
  const checkSetup = axe.testUtils.checkSetup;
  const checkEvaluate = axe.testUtils.getCheckEvaluate('non-empty-title');
  const checkContext = axe.testUtils.MockCheckContext();

  afterEach(() => {
    fixture.innerHTML = '';
    checkContext.reset();
  });

  it('should return true if a title is present', () => {
    const params = checkSetup('<img id="target" title="woohoo" />');

    assert.isTrue(checkEvaluate.apply(checkContext, params));
  });

  it('should return false if a title is not present', () => {
    const params = checkSetup('<img id="target" />');

    assert.isFalse(checkEvaluate.apply(checkContext, params));
    assert.equal(checkContext._data.messageKey, 'noAttr');
  });

  it('should return false if a title is present, but empty', () => {
    const params = checkSetup('<img id="target" title=" " />');

    assert.isFalse(checkEvaluate.apply(checkContext, params));
    assert.equal(checkContext._data.messageKey, 'emptyAttr');
  });

  it('should collapse whitespace', () => {
    const params = checkSetup(
      '<img id="target" title=" \t \n \r \t  \t\r\n " />'
    );

    assert.isFalse(checkEvaluate.apply(checkContext, params));
    assert.equal(checkContext._data.messageKey, 'emptyAttr');
  });

  it('should return false if the element only has empty labels', () => {
    [
      '<label for="target"> </label><input id="target" title="woohoo" />',
      '<label><input id="target" title="woohoo" /></label>'
    ].forEach(content => {
      const params = checkSetup(content);
      assert.isFalse(checkEvaluate.apply(checkContext, params));
      assert.equal(checkContext._data.messageKey, 'emptyLabel');
    });
  });

  it('should return true if a label has text, is hidden or names another element', () => {
    [
      '<label for="target"></label><label for="target">Text</label><input id="target" title="woohoo" />',
      '<label for="target" hidden></label><input id="target" title="woohoo" />',
      '<label for="target" aria-labelledby="ref"></label><i id="ref">Text</i><input id="target" title="woohoo" />',
      '<label><input /><input id="target" title="woohoo" /></label>'
    ].forEach(content => {
      const params = checkSetup(content);
      assert.isTrue(checkEvaluate.apply(checkContext, params), content);
    });
  });
});
