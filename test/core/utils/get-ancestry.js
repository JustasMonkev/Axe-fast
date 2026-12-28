describe('axe.utils.getAncestry', () => {
  const html = axe.testUtils.html;
  const fixture = document.getElementById('fixture');

  afterEach(() => {
    fixture.innerHTML = '';
  });

  it('should be a function', () => {
    assert.isFunction(axe.utils.getAncestry);
  });

  it('should generate an ancestry selector', () => {
    fixture.innerHTML = '<div>1</div> <p>2</p> <p>3</p>';

    const sel1 = axe.utils.getAncestry(fixture.children[0]);
    assert.equal(sel1, 'html > body > div:nth-child(1) > div:nth-child(1)');
    assert.isNotNull(document.querySelector(sel1));

    const sel2 = axe.utils.getAncestry(fixture.children[1]);
    assert.equal(sel2, 'html > body > div:nth-child(1) > p:nth-child(2)');
    assert.isNotNull(document.querySelector(sel1));

    const sel3 = axe.utils.getAncestry(fixture.children[2]);
    assert.equal(sel3, 'html > body > div:nth-child(1) > p:nth-child(3)');
    assert.isNotNull(document.querySelector(sel1));
  });

  it('should not throw when there is no parent', () => {
    const node = document.createElement('section');
    assert.doesNotThrow(() => axe.utils.getAncestry(node));
  });

  it('generates selectors of nested shadow trees', () => {
    const node = document.createElement('section');
    fixture.appendChild(node);

    const shadowRoot1 = node.attachShadow({ mode: 'open' });
    shadowRoot1.innerHTML = '<div><article><slot /></article</div>';

    const shadowRoot2 = shadowRoot1
      .querySelector('article')
      .attachShadow({ mode: 'open' });
    shadowRoot2.innerHTML = '<h1>Hello world</h1>';

    const target = shadowRoot2.querySelector('h1');
    const sel = axe.utils.getAncestry(target);
    assert.deepEqual(sel, [
      'html > body > div:nth-child(1) > section',
      'div > article',
      'h1'
    ]);
  });

  it('generates selectors of siblings in shadow tree', () => {
    const node = document.createElement('section');
    fixture.appendChild(node);

    const shadowRoot = node.attachShadow({ mode: 'open' });
    shadowRoot.innerHTML = '<div>1</div> <div>2</div>';

    const sel1 = axe.utils.getAncestry(shadowRoot.children[0]);
    assert.deepEqual(sel1, [
      'html > body > div:nth-child(1) > section',
      'div:nth-child(1)'
    ]);

    const sel2 = axe.utils.getAncestry(shadowRoot.children[1]);
    assert.deepEqual(sel2, [
      'html > body > div:nth-child(1) > section',
      'div:nth-child(2)'
    ]);
  });

  describe('with the positions from the selector data', () => {
    const getOptions = () => {
      axe.setup(fixture);
      return { selectorData: axe._selectorData };
    };

    it('does not search through the siblings', () => {
      fixture.innerHTML = '<p></p>'.repeat(5);
      const options = getOptions();
      const spy = sinon.spy(Array.prototype, 'indexOf');
      try {
        [...fixture.children].forEach((node, i) => {
          assert.equal(
            axe.utils.getAncestry(node, options),
            `html > body > div:nth-child(1) > p:nth-child(${i + 1})`
          );
        });
        assert.isFalse(spy.thisValues.includes(fixture.children));
      } finally {
        spy.restore();
      }
    });

    it('is right when siblings are added, moved or removed', () => {
      fixture.innerHTML = '<b></b><i></i><u></u>';
      const options = getOptions();
      const [b, i, u] = fixture.children;
      const positions = () =>
        [b, i, u].map(
          node => axe.utils.getAncestry(node, options).match(/\d+/g)[1]
        );
      fixture.prepend(document.createElement('p'));
      assert.deepEqual(positions(), ['2', '3', '4']);
      fixture.append(b);
      assert.deepEqual(positions(), ['4', '2', '3']);
      fixture.firstChild.remove();
      assert.deepEqual(positions(), ['3', '1', '2']);
    });

    it('is right in a shadow tree and for elements without a slot', () => {
      fixture.innerHTML = '<section><b></b><i></i></section>';
      const host = fixture.firstChild;
      const shadowRoot = host.attachShadow({ mode: 'open' });
      shadowRoot.innerHTML =
        '<p></p><p><slot name="none"><a></a><a></a></slot></p>';
      const options = getOptions();
      const nodes = [
        ...host.children,
        ...shadowRoot.children,
        ...shadowRoot.querySelectorAll('a')
      ];
      for (const node of nodes) {
        assert.deepEqual(
          axe.utils.getAncestry(node, options),
          axe.utils.getAncestry(node)
        );
      }
      assert.include(
        axe.utils.getAncestry(nodes[1], options),
        'i:nth-child(2)'
      );
      assert.equal(
        axe.utils.getAncestry(nodes[3], options)[1],
        'p:nth-child(2)'
      );
    });

    it('is right in a form with a control named children', () => {
      fixture.innerHTML =
        '<form><input name="children"><input name="parentNode"><input name="length"></form>';
      const options = getOptions();
      assert.equal(
        axe.utils.getAncestry(fixture.querySelector('[name=length]'), options),
        'html > body > div:nth-child(1) > form > input:nth-child(3)'
      );
    });
  });

  it('escapes the node name', () => {
    fixture.innerHTML = html`
<div>
  <hello="world">
    <button id="target1">button</button>
  </hello="world">
</div>
<emoji-👍>
  <button id="target2">button</button>
</emoji-👍>
`;

    const sel1 = axe.utils.getAncestry(document.querySelector('#target1'));
    assert.equal(
      sel1,
      'html > body > div:nth-child(1) > div:nth-child(1) > hello\\=\\"world\\" > button'
    );
    assert.isNotNull(document.querySelector(sel1));

    const sel2 = axe.utils.getAncestry(document.querySelector('#target2'));
    assert.equal(
      sel2,
      'html > body > div:nth-child(1) > emoji-👍:nth-child(2) > button'
    );
    assert.isNotNull(document.querySelector(sel2));
  });

  it('should count the siblings of an element with NaN as its id', () => {
    fixture.innerHTML = '<p></p><p id="NaN"></p>';
    const ancestry = axe.utils.getAncestry(document.getElementById('NaN'));
    assert.match(ancestry, /p:nth-child\(2\)$/);
  });
});
