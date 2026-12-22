describe('landmark-is-unique', () => {
  const checkContext = new axe.testUtils.MockCheckContext();
  let fixture;
  let axeFixtureSetup;

  beforeEach(() => {
    fixture = document.getElementById('fixture');
    axeFixtureSetup = axe.testUtils.fixtureSetup;
  });

  afterEach(() => {
    axe._tree = undefined;
    checkContext.reset();
  });

  it('should return true, with correct role and no accessible text', () => {
    axeFixtureSetup('<div role="main">test</div>');
    const node = fixture.querySelector('div');
    const expectedData = {
      accessibleText: null,
      role: 'main'
    };
    axe._tree = axe.utils.getFlattenedTree(fixture);
    const virtualNode = axe.utils.getNodeFromTree(axe._tree[0], node);
    assert.isTrue(
      axe.testUtils
        .getCheckEvaluate('landmark-is-unique')
        .call(checkContext, node, {}, virtualNode)
    );
    assert.deepEqual(checkContext._data, expectedData);
    assert.deepEqual(checkContext._relatedNodes, [node]);
  });

  it('should return true, with correct role and the accessible text lowercased', () => {
    axeFixtureSetup('<div role="main" aria-label="TEST text">test</div>');
    const node = fixture.querySelector('div');
    const expectedData = {
      accessibleText: 'test text',
      role: 'main'
    };
    axe._tree = axe.utils.getFlattenedTree(fixture);
    const virtualNode = axe.utils.getNodeFromTree(axe._tree[0], node);
    assert.isTrue(
      axe.testUtils
        .getCheckEvaluate('landmark-is-unique')
        .call(checkContext, node, {}, virtualNode)
    );
    const { contentHash, ...data } = checkContext._data;
    assert.deepEqual(data, expectedData);
    assert.isString(contentHash);
    assert.deepEqual(checkContext._relatedNodes, [node]);
  });

  describe('contentHash', () => {
    function getHashes(html) {
      axeFixtureSetup(html, { shadow: true });
      const evaluate = axe.testUtils.getCheckEvaluate('landmark-is-unique');
      return axe.commons.dom.queryDom(axe._tree, 'nav').map(vNode => {
        evaluate.call(checkContext, vNode.actualNode, {}, vNode);
        return checkContext._data.contentHash;
      });
    }

    it('is the same for landmarks with identical content', () => {
      const hashes = getHashes(
        '<nav aria-label="Pages"><a id="top" href="#1">1</a></nav>' +
          '<nav aria-label="Pages">\n<a id="bottom" href="#1"> 1 </a>\n</nav>'
      );
      assert.isString(hashes[0]);
      assert.equal(hashes[0], hashes[1]);
    });

    it('is different when the content is not identical', () => {
      const hashes = getHashes(
        [
          '<a href="#1">1</a>',
          '<a href="#1">2</a>',
          '<a href="#2">1</a>',
          '<a>1</a>',
          '<button>1</button>',
          '<a href="#1" aria-label="Page 1">1</a>',
          '<a href="#1" aria-labelledby="label">1</a>',
          '<a href="#1"><img src="#" alt="1"></a>',
          '<div><template shadowrootmode="open">1</template></div>'
        ]
          .map(content => `<nav aria-label="Pages">${content}</nav>`)
          .join('') + '<p id="label">First</p>'
      );
      assert.lengthOf(hashes, 9);
      assert.equal(new Set(hashes).size, 9);
      hashes.forEach(hash => assert.isString(hash));
    });

    it('is not set for landmarks without a name or without content', () => {
      const hashes = getHashes(
        '<nav>text</nav>' +
          '<nav aria-label="Pages"></nav>' +
          '<nav aria-label="Pages"><ul><li> </li></ul></nav>'
      );
      assert.deepEqual(hashes, [undefined, undefined, undefined]);
    });
  });
});
