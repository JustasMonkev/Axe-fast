describe('aria-hidden on html and body', () => {
  let results;

  before(async () => {
    await new Promise(resolve => axe.testUtils.awaitNestedLoad(resolve));
    results = await axe.run({
      runOnly: ['aria-hidden-focus', 'button-name', 'landmark-one-main']
    });
  });

  function getTargets(ruleId) {
    const rule = results.violations.find(({ id }) => id === ruleId);
    return rule?.nodes.map(node => node.target);
  }

  it('reports hidden content inside the page and the hidden body of a frame', () => {
    assert.deepEqual(getTargets('aria-hidden-focus'), [
      ['#hidden-group'],
      ['#hidden-frame', '#frame-body']
    ]);
  });

  it('tests the content of the page', () => {
    assert.deepEqual(getTargets('button-name'), [['#unnamed']]);
  });

  it('reports a missing main landmark', () => {
    assert.deepInclude(getTargets('landmark-one-main'), ['#root']);
  });
});
