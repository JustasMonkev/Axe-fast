describe('duplicate-id', () => {
  const html = axe.testUtils.html;

  const fixture = document.getElementById('fixture');

  const checkContext = axe.testUtils.MockCheckContext();

  afterEach(() => {
    fixture.innerHTML = '';
    checkContext.reset();
  });

  it('should return true if there is only one element with an ID', () => {
    fixture.innerHTML = '<div id="target"></div>';
    const node = fixture.querySelector('#target');
    assert.isTrue(
      axe.testUtils
        .getCheckEvaluate('duplicate-id')
        .call(checkContext, node, undefined, new axe.VirtualNode(node))
    );
    assert.deepEqual(checkContext._data, { id: node.id });
    assert.deepEqual(checkContext._relatedNodes, []);
  });

  it('should return false if there are multiple elements with an ID', () => {
    axe.testUtils.fixtureSetup(
      '<div id="target"></div><div id="target"></div>'
    );
    const node = fixture.querySelector('#target');
    assert.isFalse(
      axe.testUtils
        .getCheckEvaluate('duplicate-id')
        .call(checkContext, node, undefined, axe.utils.getNodeFromTree(node))
    );
    assert.deepEqual(checkContext._data, { id: node.id });
    assert.deepEqual(checkContext._relatedNodes, [node.nextSibling]);
  });

  it('should return remove duplicates', () => {
    assert.deepEqual(
      checks['duplicate-id'].after([
        { data: 'a' },
        { data: 'b' },
        { data: 'b' }
      ]),
      [{ data: 'a' }, { data: 'b' }]
    );
  });

  it('should remove duplicates when data is an object with id', () => {
    assert.deepEqual(
      checks['duplicate-id'].after([
        { data: { id: 'a' } },
        { data: { id: 'b', messageKey: 'hidden' } },
        { data: { id: 'b' } }
      ]),
      [{ data: { id: 'a' } }, { data: { id: 'b', messageKey: 'hidden' } }]
    );
  });

  [
    [
      'some elements are',
      '<p id="target" hidden></p><p id="target"></p><p id="target"></p>'
    ],
    [
      'other elements are',
      '<p id="target"></p><p id="target" style="display: none"></p>'
    ],
    [
      'all elements are',
      '<p id="target" hidden></p><p id="target" aria-hidden="true"></p>'
    ],
    [
      'an element without a slot is',
      '<p id="target"></p><div><template shadowrootmode="open"></template><p id="target"></p></div>'
    ]
  ].forEach(([title, content]) => {
    it(`should use the hidden message when ${title} hidden`, () => {
      axe.testUtils.fixtureSetup(content, { shadow: true });
      const node = fixture.querySelector('#target');
      assert.isFalse(
        axe.testUtils
          .getCheckEvaluate('duplicate-id-aria')
          .call(checkContext, node, undefined, axe.utils.getNodeFromTree(node))
      );
      assert.deepEqual(checkContext._data, {
        id: 'target',
        messageKey: 'hidden'
      });
      assert.include(
        axe.utils.getCheckMessage(
          'duplicate-id-aria',
          'fail',
          checkContext._data
        ),
        'target. Hidden elements'
      );
    });
  });

  it('should look up the elements with an id once', () => {
    axe.testUtils.fixtureSetup('<p id="target"></p><p id="target"></p>');
    const spy = sinon.spy(document, 'querySelectorAll');
    try {
      for (const vNode of axe.utils.querySelectorAll(axe._tree, '#target')) {
        axe.testUtils
          .getCheckEvaluate('duplicate-id')
          .call(checkContext, vNode.actualNode, undefined, vNode);
      }
      assert.equal(spy.withArgs('[id="target"]').callCount, 1);
    } finally {
      spy.restore();
    }
  });

  it('should ignore empty ids', () => {
    fixture.innerHTML =
      '<div data-testelm="1" id=""></div><div data-testelm="2"  id=""></div>';
    const node = fixture.querySelector('[data-testelm="1"]');

    assert.isTrue(
      axe.testUtils
        .getCheckEvaluate('duplicate-id')
        .call(checkContext, node, undefined, new axe.VirtualNode(node))
    );
  });

  it('should allow overwrote ids', () => {
    fixture.innerHTML = html`
      <form data-testelm="1" id="target">
        <label
          >mylabel
          <input name="id" />
        </label>
      </form>
    `;
    const node = fixture.querySelector('[data-testelm="1"]');

    assert.isTrue(
      axe.testUtils
        .getCheckEvaluate('duplicate-id')
        .call(checkContext, node, undefined, new axe.VirtualNode(node))
    );
  });

  it('should find duplicate IDs in the same shadow DOM', () => {
    const div = document.createElement('div');
    div.id = 'target';
    const shadow = div.attachShadow({ mode: 'open' });
    shadow.innerHTML = '<span id="target"></span><p id="target">text</p>';
    const node = shadow.querySelector('span');
    fixture.appendChild(div);

    assert.isFalse(
      axe.testUtils
        .getCheckEvaluate('duplicate-id')
        .call(checkContext, node, undefined, new axe.VirtualNode(node))
    );
    assert.lengthOf(checkContext._relatedNodes, 1);
    assert.deepEqual(checkContext._relatedNodes, [shadow.querySelector('p')]);
  });

  it('should ignore duplicate IDs if they are in different document roots', () => {
    const node = document.createElement('div');
    node.id = 'target';
    const shadow = node.attachShadow({ mode: 'open' });
    shadow.innerHTML = '<span id="target"></span>';
    fixture.appendChild(node);

    assert.isTrue(
      axe.testUtils
        .getCheckEvaluate('duplicate-id')
        .call(checkContext, node, undefined, new axe.VirtualNode(node))
    );
    assert.lengthOf(checkContext._relatedNodes, 0);
  });

  it('should ignore same IDs outside shadow trees', () => {
    const div = document.createElement('div');
    div.id = 'target';
    const shadow = div.attachShadow({ mode: 'open' });
    shadow.innerHTML = '<span id="target"></span>';
    const node = shadow.querySelector('#target');
    fixture.appendChild(div);

    assert.isTrue(
      axe.testUtils
        .getCheckEvaluate('duplicate-id')
        .call(checkContext, node, undefined, new axe.VirtualNode(node))
    );
    assert.lengthOf(checkContext._relatedNodes, 0);
  });

  it('should compare slotted content with the light DOM', () => {
    const node = document.createElement('div');
    node.id = 'target';
    node.innerHTML = '<p id="target">text</p>';
    const shadow = node.attachShadow({ mode: 'open' });
    shadow.innerHTML = '<span id="target"><slot></slot></span>';
    fixture.appendChild(node);

    assert.isFalse(
      axe.testUtils
        .getCheckEvaluate('duplicate-id')
        .call(checkContext, node, undefined, new axe.VirtualNode(node))
    );
    assert.lengthOf(checkContext._relatedNodes, 1);
    assert.deepEqual(checkContext._relatedNodes, [node.querySelector('p')]);
  });
});
