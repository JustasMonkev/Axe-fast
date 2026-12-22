describe('summary-name ACT mapping', () => {
  it('exposes ACT 2t702h through the public rule metadata', () => {
    const rule = axe.getRules().find(({ ruleId }) => ruleId === 'summary-name');

    assert.exists(rule);
    assert.include(rule.actIds, '2t702h');
  });

  [
    'button',
    'BUTTON',
    'foo button',
    'disclosure-triangle button',
    'switch',
    'Switch',
    'textbox',
    'heading',
    'heading none'
  ].forEach(role => {
    it(`reports an unnamed summary with role="${role}" once`, async () => {
      const vNode = axe.testUtils.queryFixture(
        `<details><summary id="target" role="${role}"></summary>Text</details>`
      );
      const { violations } = await axe.run(vNode.actualNode, {
        runOnly: [
          'summary-name',
          'aria-command-name',
          'aria-toggle-field-name',
          'aria-input-field-name',
          'empty-heading'
        ]
      });
      assert.lengthOf(violations, 1);
    });
  });
});
