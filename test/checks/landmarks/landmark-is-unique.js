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
    assert.deepEqual(checkContext._data, expectedData);
    assert.deepEqual(checkContext._relatedNodes, [node]);
  });

  describe('contentHash', () => {
    function getHashes(html) {
      axeFixtureSetup(html, { shadow: true });
      const evaluate = axe.testUtils.getCheckEvaluate('landmark-is-unique');
      return axe.commons.dom
        .queryDom(axe._tree, 'nav, section')
        .map(vNode => {
          evaluate.call(checkContext, vNode.actualNode, {}, vNode);
          return checkContext._data;
        })
        .map(({ contentHash }) => contentHash);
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
          '<a href="#1">1</a><a>1</a>',
          '<a href="#1">1</a><img src="#" alt="">',
          '<a href="#1">1</a><img srcset="a.png" alt="">',
          '<a href="#1">1</a><img srcset="b.png" alt="">',
          '<a href="#1" aria-current="page">1</a>',
          '<a href="#1" aria-label="Page 1">1</a>',
          '<a href="#1" aria-labelledby="label">1</a>',
          '<a href="#1"><img src="#" alt="1"></a>',
          '<div><template shadowrootmode="open"><a href="#1">2</a>1</template></div>'
        ]
          .map(content => `<nav aria-label="Pages">${content}</nav>`)
          .join('') + '<p id="label">First</p>'
      );
      assert.lengthOf(hashes, 12);
      assert.equal(new Set(hashes).size, 12);
      hashes.forEach(hash => assert.isString(hash));
    });

    it('is different when other parts of the same content are hidden', () => {
      const hashes = getHashes(
        [
          ['', ''],
          ['display: none', ''],
          ['', 'display: none'],
          ['visibility: hidden', 'visibility: visible'],
          ['content-visibility: hidden', '']
        ]
          .map(
            ([outer, inner]) =>
              `<nav aria-label="Pages"><a href="#1">1</a><p style="${outer}">Go to <a href="#2" style="${inner}">2</a></p></nav>`
          )
          .join('')
      );
      assert.lengthOf(hashes, 5);
      assert.equal(new Set(hashes).size, 5);
      hashes.forEach(hash => assert.isString(hash));
    });

    it('is the same when the same parts are hidden', () => {
      const hashes = getHashes(
        '<style>.hide { display: none }</style>' +
          '<nav aria-label="Pages"><a href="#1">1</a><a href="#2" class="hide">2</a></nav>' +
          '<nav aria-label="Pages"><a href="#1">1</a><a href="#2" style="display: none">2</a></nav>'
      );
      assert.isString(hashes[0]);
      assert.equal(hashes[0], hashes[1]);
    });

    it('is not set when no other navigation has the same name', () => {
      const hashes = getHashes(
        '<nav aria-label="Pages"><a href="#1">1</a></nav>' +
          '<nav aria-label="Chapters"><a href="#1">1</a></nav>'
      );
      assert.deepEqual(hashes, [undefined, undefined]);
    });

    [
      '',
      '<ul><li> </li></ul>',
      '1',
      '<a>1</a>',
      '<a href="#">1</a>',
      '<a href="#1" style="display: none">1</a>',
      '<a href="javascript:next()">1</a>',
      '<a href="#1" role="button">1</a>',
      '<a href="#1">1</a><button>Next</button>',
      '<a href="#1">1</a><button disabled>Next</button>',
      '<a href="#1">1</a><span role="button">Next</span>',
      '<a href="#1">1</a><span tabindex="0">Next</span>',
      '<a href="#1">1</a><input aria-label="Page">',
      '<a href="#1">1</a><iframe title="Page"></iframe>',
      '<a href="#1">1</a><canvas></canvas>'
    ].forEach(content => {
      it(`is not set when the purpose is unclear: ${content}`, () => {
        const hashes = getHashes(
          `<nav aria-label="Pages">${content}</nav>`.repeat(2)
        );
        assert.lengthOf(hashes, 2);
        hashes.forEach(hash => assert.isNotOk(hash));
      });
    });

    it('is not set for landmarks without a name or with another role', () => {
      const hashes = getHashes(
        '<nav><a href="#1">1</a></nav>'.repeat(2) +
          '<section aria-label="Reviews"><a href="#1">1</a></section>'.repeat(2)
      );
      assert.deepEqual(hashes, Array(4).fill(undefined));
    });
  });
});
