describe('axe.utils.getXpath', () => {
  const html = axe.testUtils.html;

  const fixture = document.getElementById('fixture');

  afterEach(() => {
    fixture.innerHTML = '';
  });

  // @see https://stackoverflow.com/a/14284815/2124254
  function getElementByXPath(path) {
    return document.evaluate(
      path,
      document,
      () => 'http://www.w3.org/1998/Math/MathML',
      XPathResult.FIRST_ORDERED_NODE_TYPE,
      null
    ).singleNodeValue;
  }

  it('should be a function', () => {
    assert.isFunction(axe.utils.getXpath);
  });

  it('should generate an XPath selector', () => {
    const node = document.createElement('div');
    fixture.appendChild(node);

    const sel = axe.utils.getXpath(node);

    assert.equal(sel, "//div[@id='fixture']/div");
    assert.equal(node, getElementByXPath(sel));
  });

  it('should handle special characters', () => {
    const node = document.createElement('div');
    node.id = 'monkeys#are.animals\\ok';
    fixture.appendChild(node);

    const sel = axe.utils.getXpath(node);

    assert.equal(sel, "//div[@id='monkeys#are.animals\\ok']");

    assert.equal(node, getElementByXPath(sel));
  });

  it('should stop on unique ID', () => {
    const node = document.createElement('div');
    node.id = 'monkeys';
    fixture.appendChild(node);

    const sel = axe.utils.getXpath(node);
    assert.equal(sel, "//div[@id='monkeys']");
    assert.equal(node, getElementByXPath(sel));
  });

  it('should use the nearest unique ID', () => {
    fixture.innerHTML = html`
      <div id="dogs">
        <div>
          <div>
            <div id="monkeys">
              <div></div>
            </div>
          </div>
        </div>
      </div>
    `;
    const node = fixture.querySelector('#monkeys > div');

    const sel = axe.utils.getXpath(node);
    assert.equal(sel, "//div[@id='monkeys']/div");
    assert.equal(node, getElementByXPath(sel));
  });

  it('should not use ids if they are not unique', () => {
    let node = document.createElement('div');
    node.id = 'monkeys';
    fixture.appendChild(node);

    node = document.createElement('div');
    node.id = 'monkeys';
    fixture.appendChild(node);

    const sel = axe.utils.getXpath(node);

    assert.equal(sel, "//div[@id='fixture']/div[2]");
    assert.equal(node, getElementByXPath(sel));
  });

  it('should properly calculate number when siblings are of different type', () => {
    let node, target;
    node = document.createElement('span');
    fixture.appendChild(node);

    node = document.createElement('span');
    fixture.appendChild(node);

    node = document.createElement('div');
    fixture.appendChild(node);

    node = document.createElement('div');
    target = node;
    fixture.appendChild(node);

    node = document.createElement('div');
    fixture.appendChild(node);

    node = document.createElement('span');
    fixture.appendChild(node);

    const sel = axe.utils.getXpath(target);

    assert.equal(sel, "//div[@id='fixture']/div[2]");
    assert.equal(target, getElementByXPath(sel));
  });

  it('should work on the documentElement', () => {
    const sel = axe.utils.getXpath(document.documentElement);
    assert.equal(sel, '/html');
    assert.equal(document.documentElement, getElementByXPath(sel));
  });

  it('should work on the body', () => {
    const sel = axe.utils.getXpath(document.body);
    assert.equal(sel, '/html/body');
    assert.equal(document.body, getElementByXPath(sel));
  });

  it('should work on namespaced elements', () => {
    fixture.innerHTML = '<hx:include>Hello</hx:include>';
    const node = fixture.firstChild;
    const sel = axe.utils.getXpath(node);

    assert.equal(sel, "//div[@id='fixture']/hx:include");
    // couldn't figure out how to use document.evaluate to select an element with namespace
  });

  it('should give the path of the root for a document', () => {
    assert.equal(axe.utils.getXpath(document), '/html');
  });

  it('should give no path without a node', () => {
    assert.equal(axe.utils.getXpath(null), '');
  });

  it('should give the path of the parent for a text node', () => {
    fixture.innerHTML = '<p>one</p><p>two</p>';
    const sel = axe.utils.getXpath(fixture.lastChild.firstChild);
    assert.equal(sel, "//div[@id='fixture']/p[2]");
  });

  it('should work on detached elements', () => {
    const node = document.createElement('div');
    node.innerHTML = '<p></p><p><b></b></p>';
    const sel = axe.utils.getXpath(node.querySelector('b'));
    assert.equal(sel, '/div/p[2]/b');
  });

  it('should start at the shadow root', () => {
    fixture.innerHTML = '<div id="host"></div>';
    const root = fixture.firstChild.attachShadow({ mode: 'open' });
    root.innerHTML = '<p></p><p><b></b></p>';
    const sel = axe.utils.getXpath(root.querySelector('b'));
    assert.equal(sel, '/p[2]/b');
  });

  it('should work on forms with controls that hide DOM properties', () => {
    fixture.innerHTML = html`
      <form></form>
      <form id="unique">
        <input name="id" />
        <input name="parentNode" />
        <input name="getAttribute" />
      </form>
      <form>
        <input name="parentNode" />
        <input name="nodeName" />
        <input name="nodeType" />
        <input name="ownerDocument" />
      </form>
    `;
    const [, unique, last] = fixture.querySelectorAll('form');
    assert.equal(axe.utils.getXpath(unique), "//form[@id='unique']");
    assert.equal(axe.utils.getXpath(last), "//div[@id='fixture']/form[3]");
  });

  it('should ignore a second argument that has no known answers', () => {
    fixture.innerHTML = '<p></p><p></p>';
    const paths = Array.from(fixture.children).map(axe.utils.getXpath);
    assert.deepEqual(paths, [
      "//div[@id='fixture']/p",
      "//div[@id='fixture']/p[2]"
    ]);
  });

  describe('with known answers', () => {
    const getKnown = () => ({
      xpaths: new Map(),
      uniqueIds: new Map(),
      counts: new Map()
    });

    it('should give the same paths in any order', () => {
      fixture.innerHTML = html`
        <i></i>text
        <p id="same"></p>
        <p id="same">
          <b></b><i></i><b><u></u></b>
        </p>
        <!-- comment -->
        <form><input name="previousSibling" /><input name="parentNode" /></form>
        <p id="null"></p>
        <p id="">
          <svg>
            <g></g>
            <g></g>
          </svg>
        </p>
        <form><input name="parentNode" /><input name="id" /></form>
        <p id="SAME"></p>
        <p></p>
      `;
      const nodes = [
        ...document.querySelectorAll('*'),
        ...Array.from(fixture.childNodes)
      ];
      const expected = nodes.map(node => axe.utils.getXpath(node));
      for (const list of [nodes, nodes.slice().reverse()]) {
        const known = getKnown();
        list.concat(list).forEach(node => {
          assert.equal(
            axe.utils.getXpath(node, { known }),
            expected[nodes.indexOf(node)]
          );
        });
      }
    });

    it('should tell the ids of two documents apart', () => {
      const other = document.implementation.createHTMLDocument('');
      other.body.innerHTML = '<p id="same"></p><p id="same"></p>';
      fixture.innerHTML = '<p id="same"></p>';
      const known = getKnown();
      const getPath = node => axe.utils.getXpath(node, { known });
      assert.equal(getPath(fixture.firstChild), "//p[@id='same']");
      assert.equal(getPath(other.body.lastChild), '/html/body/p[2]');
    });

    it('should ignore the letter case of ids in quirks mode', () => {
      const quirks = new DOMParser().parseFromString(
        '<p id="a"></p><p id="A"></p>',
        'text/html'
      );
      const known = getKnown();
      const path = axe.utils.getXpath(quirks.body.lastChild, { known });
      assert.equal(quirks.compatMode, 'BackCompat');
      assert.equal(path, '/html/body/p[2]');
    });

    it('should look at each sibling and each id once', () => {
      fixture.innerHTML = '<p id="same"></p>'.repeat(20);
      const { get } = Object.getOwnPropertyDescriptor(
        Node.prototype,
        'previousSibling'
      );
      const querySelectorAll = sinon.spy(document, 'querySelectorAll');
      let steps = 0;
      const known = getKnown();
      try {
        for (const node of fixture.children) {
          Object.defineProperty(node, 'previousSibling', {
            get() {
              steps++;
              return get.call(node);
            }
          });
        }
        for (const node of fixture.children) {
          axe.utils.getXpath(node, { known });
        }
        assert.equal(steps, 20);
        assert.equal(querySelectorAll.withArgs('#same').callCount, 1);
      } finally {
        querySelectorAll.restore();
      }
    });
  });
});
