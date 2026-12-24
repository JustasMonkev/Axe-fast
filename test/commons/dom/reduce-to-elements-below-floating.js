describe('dom.reduceToElementsBelowFloating', () => {
  const { fixtureSetup, html } = axe.testUtils;
  const { reduceToElementsBelowFloating } = axe.commons.dom;

  function reduceIds(ids) {
    const elements = ids.map(id => document.getElementById(id));
    const target = document.getElementById('target');
    return reduceToElementsBelowFloating(elements, target).map(({ id }) => id);
  }

  beforeEach(() => {
    fixtureSetup(html`
      <div id="fixed" style="position: fixed">Fixed</div>
      <div id="sticky" style="position: sticky">Sticky</div>
      <div id="relative" style="position: relative">Relative</div>
      <div id="target">Target</div>
    `);
  });

  it('removes floating elements above the target and what is on top of them', () => {
    assert.deepEqual(reduceIds(['relative', 'fixed', 'target']), ['target']);
    assert.deepEqual(reduceIds(['relative', 'sticky', 'target']), ['target']);
  });

  it('keeps elements between a floating element and the target', () => {
    assert.deepEqual(reduceIds(['fixed', 'relative', 'target']), [
      'relative',
      'target'
    ]);
  });

  it('keeps floating elements below the target', () => {
    const ids = ['relative', 'target', 'sticky', 'fixed'];
    assert.deepEqual(reduceIds(ids), ids);
  });

  it('keeps a floating target', () => {
    document.getElementById('target').style.position = 'fixed';
    const ids = ['relative', 'target', 'sticky'];
    assert.deepEqual(reduceIds(ids), ids);
  });

  it('returns nothing when all elements float and the target is not one of them', () => {
    assert.deepEqual(reduceIds(['fixed', 'sticky']), []);
  });
});
