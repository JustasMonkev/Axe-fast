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

    it('is different when text moves from outside a link to inside it', () => {
      const hashes = getHashes(
        '<nav aria-label="Pages"><a href="/x">One</a><span>Two</span></nav>' +
          '<nav aria-label="Pages"><a href="/x">One<span>Two</span></a></nav>'
      );
      assert.isString(hashes[0]);
      assert.isString(hashes[1]);
      assert.notEqual(hashes[0], hashes[1]);
    });

    it('distinguishes which link has a word from CSS and on which side', () => {
      const hashes = getHashes(
        '<style>.my::before, .also-my::before, .suffix::after { content: "My " } .silent::after { content: "\u200b\u200b" }</style>' +
          '<nav aria-label="Pages"><a class="my" href="/account">Account</a><a href="/orders">Orders</a></nav>' +
          '<nav aria-label="Pages"><a href="/account">Account</a><a class="my" href="/orders">Orders</a></nav>' +
          '<nav aria-label="Pages"><a class="suffix" href="/account">Account</a><a href="/orders">Orders</a></nav>' +
          '<nav aria-label="Pages"><a class="also-my" href="/account">Account</a><a class="silent" href="/orders">Orders</a></nav>'
      );
      hashes.forEach(hash => assert.isString(hash));
      assert.equal(new Set(hashes).size, 3);
      assert.equal(hashes[0], hashes[3]);
    });

    it('is different when other parts of the same content are hidden', () => {
      const hashes = getHashes(
        [
          ['', ''],
          ['display: none', ''],
          ['', 'display: none'],
          ['visibility: hidden', 'visibility: visible'],
          ['', 'content-visibility: hidden; display: block']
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
          '<nav aria-label="Pages"><a href="#1">1</a><p class="hide"><a href="#2">2</a></p></nav>' +
          '<nav aria-label="Pages"><a href="#1">1</a><p style="display: none"><a href="#2">2</a></p></nav>' +
          '<nav aria-label="Pages"><a href="#1">1</a><p style="content-visibility: hidden"><a href="#2">2</a></p></nav>'
      );
      assert.isString(hashes[0]);
      assert.equal(hashes[0], hashes[1]);
      assert.equal(hashes[0], hashes[2]);
    });

    it('is the same when only elements without content are hidden', () => {
      const hashes = getHashes(
        '<style>.hide * { display: none }</style>' +
          ['', ' class="hide"']
            .map(
              attr =>
                `<nav aria-label="Pages"><a href="#1"><b${attr}><i></i><img src="#" alt=""><svg><path d="M0 0h9v9z"/></svg><br>\ue001<span> | </span></b>1</a></nav>`
            )
            .join('')
      );
      assert.isString(hashes[0]);
      assert.equal(hashes[0], hashes[1]);
    });

    [
      '<span>New</span>',
      '<img src="#" alt="New">',
      '<i title="New"></i>',
      '<i aria-label="New"></i>',
      '<i role="img" aria-labelledby="new"></i>',
      '<svg><title>New</title><path d="M0 0h9v9z"/></svg>',
      '<svg><text y="20">New</text></svg>',
      '<i class="new"></i>',
      '<a href="#2"></a>'
    ].forEach(content => {
      it(`is different when this is hidden in one of them: ${content}`, () => {
        const hashes = getHashes(
          '<style>.hide * { display: none } .new::before { content: "New" }</style>' +
            ['', ' class="hide"']
              .map(
                attr =>
                  `<nav aria-label="Pages"><a href="#1">1</a><b${attr}>${content}</b></nav>`
              )
              .join('') +
            '<p id="new">New</p>'
        );
        assert.isString(hashes[0]);
        assert.isString(hashes[1]);
        assert.notEqual(hashes[0], hashes[1]);
      });
    });

    it('is different when words from CSS differ, but not when symbols do', () => {
      const hashes = getHashes(
        '<style>.bar::before { content: "|" } .icon::before { content: "\\f015" } .new::before { content: "New" }</style>' +
          ['', 'bar', 'icon', 'new']
            .map(
              name =>
                `<nav aria-label="Pages"><a href="#1" class="${name}">1</a></nav>`
            )
            .join('')
      );
      assert.isString(hashes[0]);
      assert.equal(hashes[0], hashes[1]);
      assert.equal(hashes[0], hashes[2]);
      assert.notEqual(hashes[0], hashes[3]);
    });

    it('is the same when single letters from CSS differ, with or without accents', () => {
      const hashes = getHashes(
        '<style>.plain::before { content: "e" } .composed::before { content: "\u00e9" } .decomposed::before { content: "e\u0301" }</style>' +
          ['', 'plain', 'composed', 'decomposed']
            .map(
              name =>
                `<nav aria-label="Pages"><a href="#1" class="${name}">1</a></nav>`
            )
            .join('')
      );
      assert.isString(hashes[0]);
      assert.equal(new Set(hashes).size, 1);
    });

    it('is the same with content-visibility: auto', () => {
      const hashes = getHashes(
        '<nav aria-label="Pages"><ul><li><a href="#1">1</a></ul></nav>' +
          '<nav aria-label="Pages"><ul style="content-visibility: auto"><li><a href="#1">1</a></ul></nav>'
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
