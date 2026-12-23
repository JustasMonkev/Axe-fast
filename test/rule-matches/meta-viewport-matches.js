describe('meta-viewport-matches', () => {
  const { queryFixture } = axe.testUtils;
  const context = { initiator: true };

  for (const id of ['meta-viewport', 'meta-viewport-large']) {
    describe(id, () => {
      let rule;

      beforeEach(() => {
        rule = axe.utils.getRule(id);
      });

      for (const name of ['viewport', 'Viewport', 'VIEWPORT']) {
        it(`returns true for name="${name}"`, () => {
          const vNode = queryFixture(`<meta id="target" name="${name}" />`);
          assert.isTrue(rule.matches(vNode.actualNode, vNode, context));
        });
      }

      it('returns false for other names', () => {
        const vNode = queryFixture('<meta id="target" name="description" />');
        assert.isFalse(rule.matches(vNode.actualNode, vNode, context));
      });

      it('returns false if the context is not the initiator', () => {
        const vNode = queryFixture('<meta id="target" name="viewport" />');
        assert.isFalse(
          rule.matches(vNode.actualNode, vNode, { initiator: false })
        );
      });
    });
  }
});
