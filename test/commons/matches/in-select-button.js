describe('matches.inSelectButton', () => {
  const inSelectButton = axe.commons.matches.inSelectButton;
  const fixture = document.querySelector('#fixture');

  function createSelect(...children) {
    const select = document.createElement('select');
    select.append('text', ...children);
    fixture.appendChild(select);
    axe.setup(fixture);
  }

  const create = nodeName => document.createElement(nodeName);
  const getVNode = node => axe.utils.getNodeFromTree(node);

  it('returns true for a button that is the first child of a select', () => {
    const button = create('button');
    createSelect(button, create('option'));
    assert.isTrue(inSelectButton(getVNode(button), true));
    assert.isFalse(inSelectButton(getVNode(button), false));
  });

  it('returns true for an element inside the button', () => {
    const button = create('button');
    const span = button.appendChild(create('span'));
    const content = span.appendChild(create('selectedcontent'));
    createSelect(button);
    assert.isTrue(inSelectButton(getVNode(content), true));
  });

  it('returns false for a button that is not the first child', () => {
    const button = create('button');
    createSelect(create('option'), button);
    assert.isFalse(inSelectButton(getVNode(button), true));
  });

  it('returns false for a button inside another child of the select', () => {
    const div = create('div');
    const button = div.appendChild(create('button'));
    createSelect(div);
    assert.isFalse(inSelectButton(getVNode(button), true));
  });

  it('returns false for a child of the select that is not in a button', () => {
    const content = create('selectedcontent');
    createSelect(content);
    assert.isFalse(inSelectButton(getVNode(content), true));
  });

  it('returns false for a button outside a select', () => {
    const vNode = axe.testUtils.queryFixture('<button id="target"></button>');
    assert.isFalse(inSelectButton(vNode, true));
  });

  it('works with SerialVirtualNode', () => {
    const select = new axe.SerialVirtualNode({ nodeName: 'select' });
    const button = new axe.SerialVirtualNode({ nodeName: 'button' });
    assert.isFalse(inSelectButton(button, true));

    select.children = [button];
    button.parent = select;
    assert.isTrue(inSelectButton(button, true));
  });
});
