describe('text.labelVirtual', () => {
  const html = axe.testUtils.html;

  const fixture = document.getElementById('fixture');
  afterEach(() => {
    fixture.innerHTML = '';
  });

  it('is called from text.label', () => {
    fixture.innerHTML = html`
      <div id="monkeys">monkeys</div>
      <div id="bananas">bananas</div>
      <input id="target" aria-labelledby="monkeys bananas" />
    `;

    axe.testUtils.flatTreeSetup(document.body);
    const target = fixture.querySelector('#target');
    assert.equal(axe.commons.text.label(target), 'monkeys bananas');
  });

  describe('aria-labelledby', () => {
    it('should join text with a single space', () => {
      fixture.innerHTML = html`
        <div id="monkeys">monkeys</div>
        <div id="bananas">bananas</div>
        <input id="target" aria-labelledby="monkeys bananas" />
      `;

      const tree = axe.testUtils.flatTreeSetup(document.body);
      const target = axe.commons.dom.queryDom(tree, '#target')[0];
      assert.equal(axe.commons.text.labelVirtual(target), 'monkeys bananas');
    });

    it('should filter invisible elements', () => {
      fixture.innerHTML = html`
        <div id="monkeys">monkeys</div>
        <div id="bananas" style="display: none">bananas</div>
        <input id="target" aria-labelledby="monkeys bananas" />
      `;

      const tree = axe.testUtils.flatTreeSetup(document.body);
      const target = axe.commons.dom.queryDom(tree, '#target')[0];
      assert.equal(axe.commons.text.labelVirtual(target), 'monkeys');
    });

    it('should take precedence over aria-label', () => {
      fixture.innerHTML = html`
        <div id="monkeys">monkeys</div>
        <div id="bananas">bananas</div>
        <input
          id="target"
          aria-labelledby="monkeys bananas"
          aria-label="nope"
        />
      `;

      const tree = axe.testUtils.flatTreeSetup(document.body);
      const target = axe.commons.dom.queryDom(tree, '#target')[0];
      assert.equal(axe.commons.text.labelVirtual(target), 'monkeys bananas');
    });

    it('should take precedence over explicit labels', () => {
      fixture.innerHTML = html`
        <div id="monkeys">monkeys</div>
        <div id="bananas">bananas</div>
        <label for="target">nope</label>
        <input id="target" aria-labelledby="monkeys bananas" />
      `;

      const tree = axe.testUtils.flatTreeSetup(document.body);
      const target = axe.commons.dom.queryDom(tree, '#target')[0];
      assert.equal(axe.commons.text.labelVirtual(target), 'monkeys bananas');
    });

    it('should take precedence over implicit labels', () => {
      fixture.innerHTML = html`
        <div id="monkeys">monkeys</div>
        <div id="bananas">bananas</div>
        <label
          >nope <input id="target" aria-labelledby="monkeys bananas"
        /></label>
      `;

      const tree = axe.testUtils.flatTreeSetup(document.body);
      const target = axe.commons.dom.queryDom(tree, '#target')[0];
      assert.equal(axe.commons.text.labelVirtual(target), 'monkeys bananas');
    });

    it('should ignore whitespace only labels', () => {
      fixture.innerHTML = html`
        <div id="monkeys"></div>
        <div id="bananas"></div>
        <input id="target" aria-labelledby="monkeys bananas" />
      `;

      const tree = axe.testUtils.flatTreeSetup(document.body);
      const target = axe.commons.dom.queryDom(tree, '#target')[0];
      assert.isNull(axe.commons.text.labelVirtual(target));
    });
  });

  describe('aria-label', () => {
    it('should detect it', () => {
      fixture.innerHTML = '<input id="target" aria-label="monkeys">';

      const tree = axe.testUtils.flatTreeSetup(document.body);
      const target = axe.commons.dom.queryDom(tree, '#target')[0];
      assert.equal(axe.commons.text.labelVirtual(target), 'monkeys');
    });

    it('should ignore whitespace only labels', () => {
      fixture.innerHTML = '<input id="target" aria-label="   \n	">';

      const tree = axe.testUtils.flatTreeSetup(document.body);
      const target = axe.commons.dom.queryDom(tree, '#target')[0];
      assert.isNull(axe.commons.text.labelVirtual(target));
    });

    it('should take precedence over explicit labels', () => {
      fixture.innerHTML = html`
        <label for="target">nope</label>
        <input id="target" aria-label="monkeys" />
      `;

      const tree = axe.testUtils.flatTreeSetup(document.body);
      const target = axe.commons.dom.queryDom(tree, '#target')[0];
      assert.equal(axe.commons.text.labelVirtual(target), 'monkeys');
    });

    it('should take precedence over implicit labels', () => {
      fixture.innerHTML = html`
        <label>nope <input id="target" aria-label="monkeys" /></label>
      `;

      const tree = axe.testUtils.flatTreeSetup(document.body);
      const target = axe.commons.dom.queryDom(tree, '#target')[0];
      assert.equal(axe.commons.text.labelVirtual(target), 'monkeys');
    });
  });

  describe('explicit label', () => {
    it('should detect it', () => {
      fixture.innerHTML = html`
        <label for="target">monkeys</label>
        <input id="target" />
      `;

      const tree = axe.testUtils.flatTreeSetup(document.body);
      const target = axe.commons.dom.queryDom(tree, '#target')[0];
      assert.equal(axe.commons.text.labelVirtual(target), 'monkeys');
    });

    it('should look up all labels at once during a run', () => {
      fixture.innerHTML = html`
        <label for="one">first</label>
        <label for="one">second</label>
        <label for="1:r">third</label>
        <label for="null">fourth</label>
        <input id="one" />
        <input id="1:r" />
        <input id="null" />
        <input id="ONE" />
      `;

      const tree = axe.testUtils.flatTreeSetup(document.body);
      const inputs = axe.commons.dom.queryDom(tree, 'input');
      axe._cache.set('isRunning', true);
      const one = sinon.spy(document, 'querySelector');
      const all = sinon.spy(document, 'querySelectorAll');
      try {
        assert.deepEqual(inputs.map(axe.commons.text.labelVirtual), [
          'first',
          'third',
          'fourth',
          null
        ]);
        assert.equal(one.callCount, 0);
        assert.equal(all.withArgs('label[for]').callCount, 1);
        assert.isAtMost(all.callCount, 2);
      } finally {
        one.restore();
        all.restore();
      }
    });

    it('should not remember labels outside a run', () => {
      fixture.innerHTML = html`
        <label for="target">monkeys</label>
        <input id="target" />
      `;

      const tree = axe.testUtils.flatTreeSetup(document.body);
      const target = axe.commons.dom.queryDom(tree, '#target')[0];
      assert.equal(axe.commons.text.labelVirtual(target), 'monkeys');
      fixture.querySelector('label').htmlFor = 'other';
      assert.isNull(axe.commons.text.labelVirtual(target));
    });

    it('should ignore whitespace only or empty labels', () => {
      fixture.innerHTML = html`
        <label for="target"> </label>
        <input id="target" />
      `;

      const tree = axe.testUtils.flatTreeSetup(document.body);
      const target = axe.commons.dom.queryDom(tree, '#target')[0];
      assert.isNull(axe.commons.text.labelVirtual(target));
    });

    it('should take precedence over implicit labels', () => {
      fixture.innerHTML = html`
        <label for="target">monkeys</label>
        <label>nope <input id="target" /></label>
      `;

      const tree = axe.testUtils.flatTreeSetup(document.body);
      const target = axe.commons.dom.queryDom(tree, '#target')[0];
      assert.equal(axe.commons.text.labelVirtual(target), 'monkeys');
    });
  });

  describe('implicit label', () => {
    it('should detect it', () => {
      fixture.innerHTML = html`
        <label>monkeys <input id="target" /><label> </label></label>
      `;

      const tree = axe.testUtils.flatTreeSetup(document.body);
      const target = axe.commons.dom.queryDom(tree, '#target')[0];
      assert.equal(axe.commons.text.labelVirtual(target), 'monkeys');
    });

    it('should ignore whitespace only or empty labels', () => {
      fixture.innerHTML = html`
        <label> <input id="target" /><label> </label></label>
      `;

      const tree = axe.testUtils.flatTreeSetup(document.body);
      const target = axe.commons.dom.queryDom(tree, '#target')[0];
      assert.isNull(axe.commons.text.labelVirtual(target));
    });
  });
});
