describe('landmark-no-duplicate-main virtual-rule', () => {
  function runWithMains(count) {
    const node = new axe.SerialVirtualNode({ nodeName: 'div' });
    node.children = Array.from({ length: count }, () => {
      const main = new axe.SerialVirtualNode({ nodeName: 'main' });
      main.parent = node;
      return main;
    });
    return axe.runVirtualRule('landmark-no-duplicate-main', node);
  }

  it('should fail for two main elements', () => {
    const results = runWithMains(2);

    assert.lengthOf(results.violations, 1);
    assert.lengthOf(results.violations[0].nodes, 1);
    assert.lengthOf(results.passes, 0);
    assert.lengthOf(results.incomplete, 0);
  });

  it('should pass for one main element', () => {
    const results = runWithMains(1);

    assert.lengthOf(results.violations, 0);
    assert.lengthOf(results.passes, 1);
    assert.lengthOf(results.incomplete, 0);
  });

  it('should search the whole tree when the node has a parent', () => {
    const node = new axe.SerialVirtualNode({ nodeName: 'div' });
    node.children = ['main', 'main'].map(nodeName => {
      const main = new axe.SerialVirtualNode({ nodeName });
      main.parent = node;
      main.children = [];
      return main;
    });
    const results = axe.runVirtualRule(
      'landmark-no-duplicate-main',
      node.children[0]
    );

    assert.lengthOf(results.violations, 1);
    assert.lengthOf(results.passes, 0);
  });

  it('should give the same result when called again', () => {
    runWithMains(2);
    assert.lengthOf(runWithMains(2).violations, 1);
    assert.lengthOf(runWithMains(1).passes, 1);
  });
});
