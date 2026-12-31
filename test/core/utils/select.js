describe('axe.utils.select', () => {
  const html = axe.testUtils.html;
  const $id = id => document.getElementById(id);
  const { Context } = axe._thisWillBeDeletedDoNotUse.base;
  const { fixtureSetup } = axe.testUtils;

  it('should be a function', () => {
    assert.isFunction(axe.utils.select);
  });

  it('should return an array', () => {
    assert.isArray(axe.utils.select('div', { include: [] }));
  });

  describe('selector', () => {
    it('should accept a selector', () => {
      fixtureSetup('<div id="monkeys"></div>');
      const context = new Context(document, axe._tree);
      const result = axe.utils.select('#monkeys', context);
      assert.equal(result[0].actualNode, $id('monkeys'));
    });
  });

  describe('context', () => {
    it('should include', () => {
      fixtureSetup(
        '<div id="monkeys"><div id="bananas" class="bananas"></div></div>'
      );
      const context = new Context('#monkeys', axe._tree);
      const result = axe.utils.select('.bananas', context);
      assert.deepEqual(result[0].actualNode, $id('bananas'));
    });

    it('should exclude', () => {
      fixtureSetup(
        '<div id="monkeys"><div id="bananas" class="bananas"></div></div>'
      );
      const context = new Context(
        {
          include: [['#fixture']],
          exclude: [['#monkeys']]
        },
        axe._tree
      );
      const result = axe.utils.select('.bananas', context);
      assert.isEmpty(result);
    });

    it('should pick the deepest exclude/include - exclude winning', () => {
      fixtureSetup(
        html`<div id="include1">
          <div id="exclude1">
            <div id="include2">
              <div id="exclude2">
                <div class="bananas"></div>
              </div>
            </div>
          </div>
        </div>`
      );
      const context = new Context(
        {
          include: [['#include1'], ['#include2']],
          exclude: [['#exclude1'], ['#exclude2']]
        },
        axe._tree
      );
      const result = axe.utils.select('.bananas', context);
      assert.deepEqual(result, []);
    });

    it('should pick the deepest exclude/include - include winning', () => {
      fixtureSetup(
        html`<div id="include1">
          <div id="exclude1">
            <div id="include2">
              <div id="exclude2">
                <div id="include3">
                  <div id="bananas" class="bananas"></div>
                </div>
              </div>
            </div>
          </div>
        </div>`
      );
      const context = new Context(
        {
          include: [['#include3'], ['#include2'], ['#include1']],
          exclude: [['#exclude1'], ['#exclude2']]
        },
        axe._tree
      );
      const result = axe.utils.select('.bananas', context);
      assert.deepEqual(result[0].actualNode, $id('bananas'));
    });
  });

  describe('with many excluded nodes', () => {
    const ids = nodes => nodes.map(vNode => vNode.actualNode.id);

    it('should not compare every node with every excluded node', () => {
      const count = 100;
      fixtureSetup(
        '<p><b class="bananas"></b></p><i class="bananas"></i>'.repeat(count)
      );
      const context = new Context(
        { include: [['#fixture']], exclude: [['#fixture p']] },
        axe._tree
      );
      const spy = sinon.spy(window.Node.prototype, 'contains');
      try {
        const result = axe.utils.select('.bananas', context);
        assert.lengthOf(result, count);
        assert.isTrue(result.every(vNode => vNode.props.nodeName === 'i'));
        assert.isAtMost(spy.callCount, count * 4);
      } finally {
        spy.restore();
      }
    });

    it('should include a node that is both included and excluded', () => {
      fixtureSetup(
        '<div id="outer"><div id="one"><b id="two"></b></div></div>'
      );
      const context = new Context(
        {
          include: [['#fixture'], ['#one']],
          exclude: [['#outer'], ['#one']]
        },
        axe._tree
      );
      const result = axe.utils.select('#outer, #one, #two', context);
      assert.deepEqual(ids(result), ['one', 'two']);
    });

    it('should use the lists as they are at the time of the call', () => {
      fixtureSetup('<b id="one"></b><b id="two"></b>');
      const context = new Context(
        { include: [['#fixture']], exclude: [['#one'], ['#two']] },
        axe._tree
      );
      assert.deepEqual(ids(axe.utils.select('b', context)), []);
      context.exclude.pop();
      assert.deepEqual(ids(axe.utils.select('b', context)), ['two']);
    });

    it('should not select a node that has left the included node', () => {
      fixtureSetup('<b id="one"></b><b id="two"></b><i></i>');
      const context = new Context(
        { include: [['#fixture']], exclude: [['#fixture i']] },
        axe._tree
      );
      $id('one').remove();
      assert.deepEqual(ids(axe.utils.select('b', context)), ['two']);
    });

    it('should not select a node that has moved into an excluded node', () => {
      fixtureSetup('<b id="one"></b><p><b id="two"></b></p><i></i>');
      const context = new Context(
        { include: [['#fixture']], exclude: [['#fixture i']] },
        axe._tree
      );
      const excluded = document.querySelector('#fixture i');
      excluded.append($id('one'), document.querySelector('#fixture p'));
      assert.deepEqual(ids(axe.utils.select('b', context)), []);
    });

    it('should select a node that has moved out of an excluded node', () => {
      fixtureSetup('<i><b id="one"></b></i>');
      const context = new Context(
        { include: [['#fixture']], exclude: [['#fixture i']] },
        axe._tree
      );
      document.getElementById('fixture').append($id('one'));
      assert.deepEqual(ids(axe.utils.select('b', context)), ['one']);
    });

    it('should follow an included node that has moved into an excluded node', () => {
      fixtureSetup('<p id="inner"><b id="one"></b></p><i></i>');
      const context = new Context(
        {
          include: [['#fixture'], ['#inner']],
          exclude: [['#fixture i']]
        },
        axe._tree
      );
      document.querySelector('#fixture i').append($id('inner'));
      assert.deepEqual(ids(axe.utils.select('b', context)), ['one']);
    });

    it('should follow the flat tree through slots and nested shadow roots', () => {
      const fixture = document.getElementById('fixture');
      fixture.innerHTML = '<div id="host"><b id="slotted"></b></div>';
      const root = $id('host').attachShadow({ mode: 'open' });
      root.innerHTML =
        '<div id="skipped"><slot></slot><b id="plain"></b><div id="inner"></div></div>';
      const inner = root.getElementById('inner');
      inner.attachShadow({ mode: 'open' }).innerHTML =
        '<b id="deep"></b><p><b id="deepest"></b></p>';
      const tree = axe.setup(fixture);
      const exclude = [root.getElementById('skipped')];
      const include = [fixture];
      const getIds = () =>
        ids(
          axe.utils.select(
            'b',
            new Context({ include: [...include], exclude: [...exclude] }, tree)
          )
        );

      assert.deepEqual(getIds(), []);
      include.push($id('slotted'), inner);
      assert.sameMembers(getIds(), ['slotted', 'deep', 'deepest']);
      exclude.push(inner.shadowRoot.querySelector('p'));
      assert.sameMembers(getIds(), ['slotted', 'deep']);
    });
  });

  it('should only contain unique elements', () => {
    fixtureSetup(
      '<div id="monkeys"><div id="bananas" class="bananas"></div></div>'
    );
    const context = new Context(
      {
        include: [['#fixture'], ['#monkeys']]
      },
      axe._tree
    );

    const result = axe.utils.select('.bananas', context);
    assert.lengthOf(result, 1);
    assert.equal(result[0].actualNode, $id('bananas'));
  });

  it('should not return duplicates on overlapping includes', () => {
    fixtureSetup(html`
      <div id="zero">
        <div id="one"><div id="target1" class="bananas"></div></div>
        <div id="two"><div id="target2" class="bananas"></div></div>
      </div>
    `);
    const context = new Context(
      {
        include: [['#zero'], ['#one']]
      },
      axe._tree
    );

    const result = axe.utils.select('.bananas', context);
    assert.deepEqual(
      result.map(n => n.actualNode),
      [$id('target1'), $id('target2')]
    );
    assert.equal(result.length, 2);
  });

  it('should return the cached result if one exists', () => {
    fixtureSetup(html`
      <div id="zero">
        <div id="one"><div id="target1" class="bananas"></div></div>
        <div id="two"><div id="target2" class="bananas"></div></div>
      </div>
    `);

    axe._selectCache = [
      {
        selector: '.bananas',
        result: 'fruit bat'
      }
    ];
    const context = new Context([['#zero']], axe._tree);
    const result = axe.utils.select('.bananas', context);
    assert.equal(result, 'fruit bat');
  });
});
