describe('axe.utils.withKnownPaths', () => {
  const { withKnownPaths, DqElement, nodeSerializer } = axe.utils;
  const { queryFixture } = axe.testUtils;
  const getKnown = () => axe._cache.get('knownPaths');
  const getPaths = ({ xpath, ancestry }) => ({ xpath, ancestry });
  let vNode, live, change;

  beforeEach(() => {
    vNode = queryFixture(
      '<p></p><p><b></b><b class="x"></b></p><p id="other"></p>',
      '.x'
    );
    const { actualNode } = vNode;
    live = () => ({
      xpath: [axe.utils.getXpath(actualNode)],
      ancestry: [axe.utils.getAncestry(actualNode)]
    });
    change = () => {
      actualNode.previousElementSibling?.remove();
      actualNode.parentElement.before(document.createElement('p'));
    };
  });

  it('returns the result of the function', () => {
    assert.equal(
      withKnownPaths(() => 'result'),
      'result'
    );
  });

  it('keeps answers only inside the function', () => {
    withKnownPaths(() => {
      const known = getKnown();
      withKnownPaths(() => assert.strictEqual(getKnown(), known));
      assert.strictEqual(getKnown(), known);
    });
    assert.isUndefined(getKnown());
    withKnownPaths(() => assert.equal(getKnown().xpaths.size, 0));
  });

  it('forgets the answers when the function throws', () => {
    assert.throws(() =>
      withKnownPaths(() => {
        throw new Error('broken');
      })
    );
    assert.isUndefined(getKnown());
  });

  it('forgets the answers when axe is torn down inside the function', () => {
    withKnownPaths(() => {
      axe.teardown();
      assert.isUndefined(getKnown());
    });
  });

  const node = { any: [], all: [], none: [] };
  const serializers = {
    toSpec: () => nodeSerializer.toSpec(vNode),
    mapRawResults: () =>
      nodeSerializer.mapRawResults([
        { nodes: [{ ...node, node: new DqElement(vNode) }] }
      ])[0].nodes[0].node,
    'the raw reporter': () => {
      let spec;
      const passes = [{ ...node, node: new DqElement(vNode) }];
      axe.getReporter('raw')([{ passes }], {}, ([result]) => {
        assert.isUndefined(getKnown());
        spec = result.passes[0].node;
      });
      return spec;
    }
  };
  for (const [name, serialize] of Object.entries(serializers)) {
    it(`gives the paths of the changed page in ${name}`, () => {
      axe._cache.set('isRunning', true);
      const before = live();
      assert.deepEqual(getPaths(serialize()), before);
      change();
      assert.notDeepEqual(live(), before);
      assert.deepEqual(getPaths(serialize()), live());
    });
  }
});
