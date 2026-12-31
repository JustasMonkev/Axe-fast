describe('utils.lookUpById', () => {
  const { html, fixtureSetup, getCheckEvaluate, MockCheckContext } =
    axe.testUtils;
  const fixture = document.querySelector('#fixture');
  const NativeObserver = window.MutationObserver;
  const markup = html`
    <label for="field">Name</label>
    <input id="field" />
    <div role="list" aria-owns="item"></div>
    <p role="listitem" id="item"></p>
    <button id="button"></button>
    <span id="span"></span>
  `;
  let active;

  const getVNode = node => axe.utils.getNodeFromTree(node);
  const getLabel = node => axe.commons.text.labelText(getVNode(node));
  const getOwned = node =>
    getCheckEvaluate('aria-required-parent').call(
      MockCheckContext(),
      node,
      undefined,
      getVNode(node)
    );
  const isMisc = node =>
    axe._audit.rules
      .find(({ id }) => id === 'duplicate-id')
      .matches(node, getVNode(node));

  function setup(content = markup) {
    fixtureSetup(content);
    axe._cache.set('isRunning', true);
  }

  function countSearches(root, selector, callback) {
    const spy = sinon.spy(root, 'querySelectorAll');
    try {
      callback();
      return spy.withArgs(selector).callCount;
    } finally {
      spy.restore();
    }
  }

  function runWith(evaluate, options) {
    const [rule] = axe._audit.rules.filter(({ id }) => id === 'duplicate-id');
    const { matches } = rule;
    rule.matches = function (...args) {
      evaluate();
      return matches.apply(this, args);
    };
    return axe
      .run(fixture, { runOnly: ['duplicate-id'], ...options })
      .finally(() => (rule.matches = matches));
  }

  function watchingPage() {
    const observers = [...active];
    return (
      observers.some(observer => observer.watchesIds) &&
      observers.some(observer => observer.watchesChildren)
    );
  }

  beforeEach(() => {
    active = new Set();
    window.MutationObserver = class extends NativeObserver {
      observe(node, options) {
        super.observe(node, options);
        active.add(this);
        if (node === document && options.subtree) {
          this.watchesIds =
            options.attributeFilter?.includes('id') ?? options.attributes;
          this.watchesChildren = options.childList;
        }
      }
      disconnect() {
        active.delete(this);
        return super.disconnect();
      }
    };
  });

  afterEach(() => {
    window.MutationObserver = NativeObserver;
    axe.teardown();
  });

  function testChanges(getRoot) {
    it('should search once while nothing changes', () => {
      const root = getRoot();
      const span = root.querySelector('span');
      const count = countSearches(root, '[id]', () => {
        assert.isTrue(isMisc(span));
        assert.isTrue(isMisc(span));
        span.title = 'other attributes do not matter';
        assert.isTrue(isMisc(span));
      });
      assert.equal(count, 1);
    });

    it('should see a changed id', () => {
      const root = getRoot();
      const [span, button] = ['span', 'button'].map(s => root.querySelector(s));
      assert.isTrue(isMisc(span));
      button.id = 'span';
      assert.isFalse(isMisc(span));
      button.id = 'button';
      assert.isTrue(isMisc(span));
    });

    it('should see a removed and an added element', () => {
      const root = getRoot('<span id="one"></span><button id="one"></button>');
      const [span, button] = ['span', 'button'].map(s => root.querySelector(s));
      assert.isFalse(isMisc(span));
      button.remove();
      assert.isTrue(isMisc(span));
      span.after(button);
      assert.isFalse(isMisc(span));
    });

    it('should see a changed label', () => {
      const root = getRoot();
      const input = root.querySelector('input');
      assert.equal(getLabel(input), 'Name');
      root.querySelector('label').htmlFor = 'other';
      assert.equal(getLabel(input), '');
      root.querySelector('label').htmlFor = 'field';
      assert.equal(getLabel(input), 'Name');
    });

    it('should see a changed owner', () => {
      const root = getRoot();
      const item = root.querySelector('p');
      const list = root.querySelector('[role=list]');
      assert.isTrue(getOwned(item));
      list.setAttribute('aria-owns', 'other');
      assert.isFalse(getOwned(item));
      list.setAttribute('aria-owns', 'other item');
      assert.isTrue(getOwned(item));
    });
  }

  describe('when a document changes during a run', () => {
    testChanges(content => {
      setup(content);
      return document;
    });
  });

  describe('when a shadow root changes during a run', () => {
    testChanges((content = markup) => {
      const host = document.createElement('div');
      const root = host.attachShadow({ mode: 'open' });
      root.innerHTML = content;
      setup(host);
      return root;
    });
  });

  it('should see a change that the observer has already reported', async () => {
    setup();
    const span = fixture.querySelector('span');
    assert.isTrue(isMisc(span));
    fixture.querySelector('button').id = 'span';
    await new Promise(resolve => setTimeout(resolve));
    assert.isFalse(isMisc(span));
    assert.isEmpty(active);
  });

  it('should not remember an owner outside a run', () => {
    fixtureSetup(markup);
    const item = fixture.querySelector('p');
    assert.isTrue(getOwned(item));
    fixture.querySelector('[role=list]').removeAttribute('aria-owns');
    assert.isFalse(getOwned(item));
    assert.isEmpty(active);
  });

  it('should search for an id with a NUL character as before', () => {
    const p = document.createElement('p');
    const button = document.createElement('button');
    p.id = 'a\0b';
    button.id = 'a\uFFFDb';
    p.append(button);
    setup(p);
    assert.isFalse(isMisc(p));
  });

  it('should disconnect the id and selector observers after a run', async () => {
    fixture.innerHTML = markup;
    let observed = false;
    await runWith(() => {
      observed ||= watchingPage();
    });
    assert.isTrue(observed);
    assert.isEmpty(active);
  });

  it('should disconnect the id and selector observers after a failed run', async () => {
    fixture.innerHTML = markup;
    let error;
    await runWith(
      () => {
        if (watchingPage()) {
          throw new Error('failed on purpose');
        }
      },
      { debug: true }
    ).catch(e => (error = e));
    assert.include(error?.message, 'failed on purpose');
    assert.isEmpty(active);
  });

  [
    ['is missing', undefined],
    ['does nothing', sinon.stub().returns({ observe() {}, disconnect() {} })],
    [
      'reports nothing',
      class {
        observe() {}
        disconnect() {}
        takeRecords() {
          return [];
        }
      }
    ],
    [
      'fails for the page',
      class extends NativeObserver {
        observe(node, options) {
          if (node === document) {
            throw new TypeError('not a node');
          }
          super.observe(node, options);
        }
      }
    ]
  ].forEach(([name, Observer]) => {
    it(`should search the page when MutationObserver ${name}`, () => {
      window.MutationObserver = Observer;
      setup();
      const span = fixture.querySelector('span');
      assert.isTrue(isMisc(span));
      fixture.querySelector('button').id = 'span';
      assert.isFalse(isMisc(span));
      assert.doesNotThrow(() => axe.teardown());
    });
  });
});
