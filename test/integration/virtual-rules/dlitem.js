describe('dlitem virtual-rule', () => {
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
    ['dl', 'dt'],
    ['dl', 'div', 'dd'],
    ['dl.list', 'div.none', 'dt']
  ].forEach(path => {
    it(`passes for ${path.join(' > ')}`, () => {
      assertResult(axe.runVirtualRule('dlitem', build(path)), 'passes');
    });
  });

  [
    ['div', 'span', 'dt'],
    ['dl.menubar', 'dd'],
    ['dl', 'div.list', 'dt']
  ].forEach(path => {
    it(`fails for ${path.join(' > ')}`, () => {
      assertResult(axe.runVirtualRule('dlitem', build(path)), 'violations');
    });
  });

  [['dt'], ['div', 'dt']].forEach(path => {
    it(`is incomplete for ${path.join(' > ')} without further ancestors`, () => {
      assertResult(axe.runVirtualRule('dlitem', build(path)), 'incomplete');
    });
  });
});
