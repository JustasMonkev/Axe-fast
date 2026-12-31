describe('aria.getAccessibleRefs', () => {
  const html = axe.testUtils.html;

  const fixture = document.getElementById('fixture');
  const getAccessibleRefs = axe.commons.aria.getAccessibleRefs;
  const shadowSupport = axe.testUtils.shadowSupport.v1;

  function setLookup(attrs) {
    axe.configure({
      standards: {
        ariaAttrs: attrs
      }
    });
  }

  before(() => {
    axe._load({});
  });

  afterEach(() => {
    fixture.innerHTML = '';
    axe.reset();
  });

  it('returns empty array by default', () => {
    fixture.innerHTML = '<div id="foo"><div>';
    const node = document.getElementById('foo');
    assert.lengthOf(getAccessibleRefs(node), 0);
  });

  it('returns array of nodes for IDs used in aria IDREF attributes', () => {
    setLookup({ 'aria-foo': { type: 'idref' } });
    fixture.innerHTML = '<div id="ref" aria-foo="foo"></div><i id="foo"></i>';
    const node = document.getElementById('foo');
    const ref = document.getElementById('ref');
    assert.deepEqual(getAccessibleRefs(node), [ref]);
  });

  it('returns array of nodes for IDs used in aria IDREFS attributes', () => {
    setLookup({ 'aria-bar': { type: 'idrefs' } });
    fixture.innerHTML =
      '<div id="ref" aria-bar="foo bar"></div><i id="foo"></i><b id="bar"></b>';

    const node1 = document.getElementById('foo');
    const node2 = document.getElementById('bar');
    const ref = document.getElementById('ref');
    assert.deepEqual(getAccessibleRefs(node1), [ref]);
    assert.deepEqual(getAccessibleRefs(node2), [ref]);
  });

  it('preserves unfiltered reference lookup across single newlines', () => {
    fixture.innerHTML = html`
      <i id="foo"></i>
      <div aria-flowto="bar&#10;foo"></div>
      <div aria-flowto="bar foo"></div>
    `;
    const node = fixture.querySelector('i');
    assert.deepEqual(getAccessibleRefs(node), [fixture.lastElementChild]);
  });

  it('keeps label references separate from description tokenization', () => {
    fixture.innerHTML = html`
      <i id="foo"></i>
      <div aria-labelledby="bar&#10;foo"></div>
      <div aria-labelledby="bar foo"></div>
    `;
    const node = fixture.querySelector('i');
    assert.deepEqual(getAccessibleRefs(node, { attr: 'aria-labelledby' }), [
      fixture.lastElementChild
    ]);
  });

  it('splits filtered ARIA ID lists at each ASCII whitespace character', () => {
    fixture.innerHTML = html`
      <input aria-describedby="a&#9;b&#10;c&#12;d&#13;e f" />
      <i id="a"></i><i id="b"></i><i id="c"></i> <i id="d"></i><i id="e"></i
      ><i id="f"></i>
    `;
    const ref = fixture.querySelector('input');
    for (const node of fixture.querySelectorAll('i')) {
      assert.deepEqual(getAccessibleRefs(node, { attr: 'aria-describedby' }), [
        ref
      ]);
    }
  });

  it('preserves nonbreaking spaces within and around ARIA IDs', () => {
    fixture.innerHTML = html`
      <input aria-describedby="&nbsp;a&nbsp;b&nbsp;" />
      <i id="&nbsp;a&nbsp;b&nbsp;"></i>
      <i id="a"></i><i id="b"></i>
    `;
    const ref = fixture.querySelector('input');
    const [target, a, b] = fixture.querySelectorAll('i');
    const options = { attr: 'aria-describedby' };
    assert.deepEqual(getAccessibleRefs(a, options), []);
    assert.deepEqual(getAccessibleRefs(b, options), []);
    assert.deepEqual(getAccessibleRefs(target, options), [ref]);
  });

  it('returns array of nodes for IDs used in label[for] attributes', () => {
    setLookup({ 'aria-foo': { type: 'idref' } });
    fixture.innerHTML = '<label id="ref" for="baz">baz</label><input id="baz">';
    const node = document.getElementById('baz');
    const ref = document.getElementById('ref');
    assert.deepEqual(getAccessibleRefs(node), [ref]);
  });

  it('returns all nodes used in aria IDREF attributes', () => {
    setLookup({ 'aria-bar': { type: 'idrefs' } });
    fixture.innerHTML =
      '<div id="ref1" aria-bar="foo"><div id="ref2" aria-bar="foo"></div><i id="foo"></i>';

    const node = document.getElementById('foo');
    const ref1 = document.getElementById('ref1');
    const ref2 = document.getElementById('ref2');

    assert.deepEqual(getAccessibleRefs(node), [ref1, ref2]);
  });

  it('does not break on a custom .children property', () => {
    setLookup({ 'aria-foo': { type: 'idref' } });
    fixture.innerHTML = '<div id="ref" aria-foo="foo"></div><i id="foo"></i>';
    const node = document.getElementById('foo');
    const ref = document.getElementById('ref');

    Object.defineProperty(node, 'children', {
      value: ['#ref']
    });
    assert.deepEqual(getAccessibleRefs(node), [ref]);
  });

  describe('when JavaScript object names are used as IDs', () => {
    const ids = [
      'prototype',
      'constructor',
      '__proto__',
      'Element',
      'nodeName',
      'valueOf',
      'toString'
    ];
    for (const id of ids) {
      it(`does not break with id="${id}"`, () => {
        setLookup({ 'aria-bar': { type: 'idrefs' } });
        fixture.innerHTML = html`<div
            id="ref"
            aria-bar="${ids.join(' ')}"
          ></div>
          <i id="${id}"></i>`;

        const node = document.getElementById(id);
        const ref = document.getElementById('ref');
        assert.deepEqual(
          getAccessibleRefs(node),
          [ref],
          `Not equal for ID ${id}`
        );
      });
    }
  });

  (shadowSupport ? it : xit)('works inside shadow DOM', () => {
    setLookup({ 'aria-bar': { type: 'idref' } });
    fixture.innerHTML = '<div id="foo"></div>';

    const shadow = document
      .getElementById('foo')
      .attachShadow({ mode: 'open' });
    shadow.innerHTML = '<div id="ref" aria-bar="bar"></div><b id="bar"></b>';

    const node = shadow.getElementById('bar');
    const ref = shadow.getElementById('ref');
    assert.deepEqual(getAccessibleRefs(node), [ref]);
  });

  (shadowSupport ? it : xit)(
    'returns empty array for IDREFs inside shadow DOM',
    () => {
      setLookup({ 'aria-foo': { type: 'idrefs' } });
      fixture.innerHTML = '<div id="foo"><div id="bar"></div></div>';
      const node1 = document.getElementById('foo');
      const node2 = document.getElementById('bar');

      const shadow = node1.attachShadow({ mode: 'open' });
      shadow.innerHTML = '<div aria-foo="foo bar"><slot></slot></div>';

      assert.lengthOf(getAccessibleRefs(node1), 0);
      assert.lengthOf(getAccessibleRefs(node2), 0);
    }
  );

  (shadowSupport ? it : xit)(
    'returns empty array for IDREFs outside shadow DOM',
    () => {
      setLookup({ 'aria-bar': { type: 'idref' } });
      fixture.innerHTML =
        '<div id="foo" aria-bar="bar"><div aria-bar="bar"></div></div>';

      const shadow = document
        .getElementById('foo')
        .attachShadow({ mode: 'open' });
      shadow.innerHTML = '<div id="bar"><slot></slot></div>';

      const node = shadow.getElementById('bar');
      assert.lengthOf(getAccessibleRefs(node), 0);
    }
  );

  (shadowSupport ? it : xit)('separates IDREFs by roots', () => {
    setLookup({ 'aria-bar': { type: 'idref' } });
    fixture.innerHTML =
      '<div id="foo"></div><div id="outside" aria-bar="foo"></div><div id="shadow"></div>';

    const shadow = document
      .getElementById('shadow')
      .attachShadow({ mode: 'open' });
    shadow.innerHTML = '<div id="foo"><div id="inside" aria-bar="foo"></div>';

    const outsideNode = document.getElementById('foo');
    const outsideRef = document.getElementById('outside');
    const insideNode = shadow.getElementById('foo');
    const insideRef = shadow.getElementById('inside');
    assert.deepEqual(getAccessibleRefs(outsideNode), [outsideRef]);
    assert.deepEqual(getAccessibleRefs(insideNode), [insideRef]);
  });

  describe('during a run', () => {
    const cache = axe._cache;

    beforeEach(() => {
      cache.set('isRunning', true);
      fixture.innerHTML = html`
        <button id="ref1" aria-labelledby="foo"></button>
        <button id="ref2" aria-describedby="foo"></button>
        <i id="foo"></i>
        <b id="foo"></b>
      `;
    });

    afterEach(() => {
      cache.clear();
    });

    it('reads the attributes once for all nodes with the same ID', () => {
      const [node1, node2] = fixture.querySelectorAll('#foo');
      const ref = document.getElementById('ref1');
      const options = { attr: 'aria-labelledby' };
      assert.deepEqual(getAccessibleRefs(node1, options), [ref]);
      const spy = sinon.spy(window.Element.prototype, 'getAttribute');
      const refs = getAccessibleRefs(node2, options);
      const reads = spy.args.filter(([name]) => name === 'aria-labelledby');
      spy.restore();
      assert.deepEqual(refs, [ref]);
      assert.lengthOf(reads, 0);
    });

    it('keeps the nodes of each attribute apart', () => {
      const node = document.getElementById('foo');
      for (const [attr, id] of [
        ['aria-labelledby', 'ref1'],
        ['aria-describedby', 'ref2']
      ]) {
        const ref = document.getElementById(id);
        assert.deepEqual(getAccessibleRefs(node, { attr }), [ref]);
      }
    });

    it('returns a new array each time', () => {
      const node = document.getElementById('foo');
      const options = { attr: 'aria-labelledby' };
      const ref = document.getElementById('ref1');
      getAccessibleRefs(node, options).push(node);
      assert.deepEqual(getAccessibleRefs(node, options), [ref]);
    });

    it('sees a changed attribute in the next run', () => {
      const node = document.getElementById('foo');
      const options = { attr: 'aria-labelledby' };
      assert.lengthOf(getAccessibleRefs(node, options), 1);
      document.getElementById('ref1').removeAttribute('aria-labelledby');
      cache.clear();
      cache.set('isRunning', true);
      assert.lengthOf(getAccessibleRefs(node, options), 0);
    });
  });

  describe('element references without an ID', () => {
    const { queryFixture, flatTreeSetup } = axe.testUtils;

    before(function () {
      if (!('ariaLabelledByElements' in window.Element.prototype)) {
        this.skip();
      }
    });

    it('returns nodes that use an ARIA element reflection property', () => {
      const target = queryFixture(html`
        <div id="target"></div>
        <button id="ref"></button>
      `).actualNode;
      const ref = document.getElementById('ref');
      ref.ariaLabelledByElements = [target];
      assert.deepEqual(getAccessibleRefs(target), [ref]);
    });

    it('returns nodes that use a property with a single element', () => {
      const target = queryFixture(html`
        <div id="target"></div>
        <div id="ref"></div>
      `).actualNode;
      const ref = document.getElementById('ref');
      ref.ariaActiveDescendantElement = target;
      assert.deepEqual(getAccessibleRefs(target), [ref]);
    });

    it('returns nodes that use elementInternals', () => {
      const target = queryFixture(html`
        <div id="target"></div>
        <x-refs id="ref"></x-refs>
      `);
      const ref = document.getElementById('ref');
      axe.utils.getNodeFromTree(ref).elementInternals = {
        ariaLabelledByElements: [target.actualNode]
      };
      assert.deepEqual(getAccessibleRefs(target), [ref]);
    });

    it('ignores elementInternals when the attribute is set', () => {
      const target = queryFixture(html`
        <div id="target"></div>
        <x-refs id="ref" aria-labelledby="foo"></x-refs>
      `);
      const ref = document.getElementById('ref');
      axe.utils.getNodeFromTree(ref).elementInternals = {
        ariaLabelledByElements: [target.actualNode]
      };
      assert.isEmpty(getAccessibleRefs(target));
    });

    it('returns the nodes in document order', () => {
      const target = queryFixture(html`
        <x-refs id="ref1"></x-refs>
        <div id="target"></div>
        <button id="ref2"></button>
        <x-refs id="ref3"></x-refs>
      `).actualNode;
      const refs = ['ref1', 'ref2', 'ref3'].map(id =>
        document.getElementById(id)
      );
      const ariaLabelledByElements = [target];
      refs[1].ariaLabelledByElements = ariaLabelledByElements;
      for (const ref of [refs[2], refs[0]]) {
        axe.utils.getNodeFromTree(ref).elementInternals = {
          ariaLabelledByElements
        };
      }
      assert.deepEqual(getAccessibleRefs(target), refs);
    });

    it('returns nodes for an element without an ID', () => {
      queryFixture('<i id="target"></i><b></b><button></button>');
      const target = fixture.querySelector('b');
      const ref = fixture.querySelector('button');
      ref.ariaLabelledByElements = [target];
      assert.deepEqual(getAccessibleRefs(target), [ref]);
    });

    it('returns a node inside shadow DOM that references an outside element', () => {
      fixture.innerHTML = '<div id="host"></div><b id="target"></b>';
      const target = document.getElementById('target');
      const shadow = document
        .getElementById('host')
        .attachShadow({ mode: 'open' });
      shadow.innerHTML = '<div><button></button></div>';
      const ref = shadow.querySelector('button');
      ref.ariaLabelledByElements = [target];
      flatTreeSetup(fixture);
      assert.deepEqual(getAccessibleRefs(target), [ref]);
    });

    it('ignores a node that only the grid added to the tree', () => {
      fixture.innerHTML =
        '<div id="host"><button></button></div><b id="target"></b>';
      const host = document.getElementById('host');
      host.attachShadow({ mode: 'open' });
      const target = document.getElementById('target');
      const ref = host.firstChild;
      ref.ariaLabelledByElements = [target];
      flatTreeSetup(fixture);
      axe.commons.dom.createGrid();
      assert.exists(axe.utils.getNodeFromTree(ref));
      assert.isEmpty(getAccessibleRefs(target));
    });

    it('returns a node once when it references the element in two ways', () => {
      const target = queryFixture(html`
        <div id="target"></div>
        <button id="ref" aria-describedby="target"></button>
      `).actualNode;
      const ref = document.getElementById('ref');
      ref.ariaLabelledByElements = [target];
      assert.deepEqual(getAccessibleRefs(target), [ref]);
    });

    it('does not copy the earlier references for each reference', () => {
      const target = queryFixture(html`
        <div id="target"></div>
        <button></button>
        <button></button>
        <button></button>
      `).actualNode;
      const refs = [...fixture.querySelectorAll('button')];
      refs.forEach(ref => {
        ref.ariaLabelledByElements = [target];
      });
      const set = sinon.spy(Map.prototype, 'set');
      const accessibleRefs = getAccessibleRefs(target);
      const calls = set.getCalls().filter(({ args }) => args[0] === target);
      set.restore();
      assert.deepEqual(accessibleRefs, refs);
      assert.lengthOf(calls, 1);
    });

    it('only returns nodes that use the attr option', () => {
      const target = queryFixture(html`
        <div id="target"></div>
        <button id="ref1" aria-labelledby="foo target"></button>
        <button id="ref2" aria-describedby="target"></button>
        <button id="ref3"></button>
        <button id="ref4"></button>
      `).actualNode;
      const [ref1, , ref3, ref4] = fixture.querySelectorAll('button');
      ref3.ariaLabelledByElements = [target];
      ref4.ariaDescribedByElements = [target];
      assert.deepEqual(getAccessibleRefs(target, { attr: 'aria-labelledby' }), [
        ref1,
        ref3
      ]);
    });
  });
});
