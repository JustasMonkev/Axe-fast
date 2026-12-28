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

  it('should look up all ids at once during a run', () => {
    axe.testUtils.fixtureSetup(
      '<p id="one"></p><p id="one"></p><p id="two"></p><p id="a b"></p><p id="1:r"></p><p id="1:r"></p>'
    );
    axe._cache.set('isRunning', true);
    const evaluate = axe.testUtils.getCheckEvaluate('duplicate-id');
    const spy = sinon.spy(document, 'querySelectorAll');
    let results;
    try {
      results = axe.utils.querySelectorAll(axe._tree, 'p').map(vNode => {
        return evaluate.call(checkContext, vNode.actualNode, undefined, vNode);
      });
      assert.equal(spy.callCount, 1);
    } finally {
      spy.restore();
    }
    assert.deepEqual(results, [false, false, true, true, false, false]);
  });

  it('should look for the trimmed id during a run', () => {
    axe.testUtils.fixtureSetup(
      '<p id=" target "></p><b id="target"></b><i id="TARGET"></i>'
    );
    axe._cache.set('isRunning', true);
    const node = fixture.querySelector('p');
    assert.isFalse(
      axe.testUtils
        .getCheckEvaluate('duplicate-id')
        .call(checkContext, node, undefined, axe.utils.getNodeFromTree(node))
    );
    assert.deepEqual(checkContext._relatedNodes, [fixture.querySelector('b')]);
  });

  it('should find an id on a form with a control named getAttribute', () => {
    axe.testUtils.fixtureSetup(
      '<p id="target"></p><form id="target"><input name="getAttribute" /></form>'
    );
    axe._cache.set('isRunning', true);
    const node = fixture.querySelector('p');
    assert.isFalse(
      axe.testUtils
        .getCheckEvaluate('duplicate-id')
        .call(checkContext, node, undefined, axe.utils.getNodeFromTree(node))
    );
    assert.deepEqual(checkContext._relatedNodes, [
      fixture.querySelector('form')
    ]);
  });

  it('should see an id that was added between two runs', async () => {
    fixture.innerHTML = '<p id="target"></p><b aria-labelledby="target"></b>';
    const run = () => axe.run(fixture, { runOnly: ['duplicate-id-aria'] });
    assert.lengthOf((await run()).incomplete, 0);
    fixture.firstChild.insertAdjacentHTML('afterend', '<p id="target"></p>');
    assert.lengthOf((await run()).incomplete, 1);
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
