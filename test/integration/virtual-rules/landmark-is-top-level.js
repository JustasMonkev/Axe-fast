describe('landmark-*-is-top-level virtual-rules', () => {
  function build(nodeNames) {
    const vNodes = nodeNames.map(
      name =>
        new axe.SerialVirtualNode({
          nodeName: name.split('.')[0],
          attributes: name.includes('.') ? { role: name.split('.')[1] } : {}
        })
    );
    vNodes.forEach((vNode, index) => {
      vNode.parent = vNodes[index - 1] ?? null;
      vNode.children = vNodes.slice(index + 1, index + 2);
    });
    return vNodes.at(-1);
  }

  function assertResult(results, expected) {
    ['passes', 'violations', 'incomplete'].forEach(type => {
      assert.lengthOf(results[type], type === expected ? 1 : 0, type);
    });
  }

  [
    ['landmark-banner-is-top-level', 'header', 'banner'],
    ['landmark-complementary-is-top-level', 'aside', 'complementary'],
    ['landmark-contentinfo-is-top-level', 'footer', 'contentinfo'],
    ['landmark-main-is-top-level', 'main', 'main']
  ].forEach(([ruleId, nodeName, role]) => {
    describe(ruleId, () => {
      it('passes at the top level', () => {
        const vNode = build(['body', 'div', nodeName]);
        assertResult(axe.runVirtualRule(ruleId, vNode), 'passes');
      });

      it('fails inside another landmark', () => {
        const vNode = build(['body', 'nav', `div.${role}`]);
        assertResult(axe.runVirtualRule(ruleId, vNode), 'violations');
      });

      it('is incomplete when the ancestors are not known', () => {
        const vNode = build([`div.${role}`]);
        vNode.parent = undefined;
        assertResult(axe.runVirtualRule(ruleId, vNode), 'incomplete');
      });
    });
  });

  ['header', 'footer'].forEach(nodeName => {
    it(`ignores a ${nodeName} in sectioning content`, () => {
      const ruleId = `landmark-${nodeName === 'header' ? 'banner' : 'contentinfo'}-is-top-level`;
      const vNode = build(['body', 'article', nodeName]);
      assertResult(axe.runVirtualRule(ruleId, vNode), null);
    });

    it(`throws for a ${nodeName} without a role when the ancestors are not known`, () => {
      const ruleId = `landmark-${nodeName === 'header' ? 'banner' : 'contentinfo'}-is-top-level`;
      const vNode = build([nodeName]);
      vNode.parent = undefined;
      assert.throws(
        () => axe.runVirtualRule(ruleId, vNode),
        'Cannot resolve parent for non-DOM nodes'
      );
    });
  });
});
