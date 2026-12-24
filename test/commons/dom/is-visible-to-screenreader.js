describe('dom.isVisibleToScreenReaders', () => {
  const html = axe.testUtils.html;

  const fixture = document.querySelector('#fixture');
  const queryFixture = axe.testUtils.queryFixture;
  const isVisibleToScreenReaders = axe.commons.dom.isVisibleToScreenReaders;

  function createContentHidden() {
    const group = document.createElement('div');
    group.innerHTML =
      '<label id="mylabel">Label</label><input aria-labelledby="mylabel" type="text" />';
    return group;
  }

  function makeShadowTreeHidden(node) {
    const root = node.attachShadow({ mode: 'open' });
    const div = document.createElement('div');
    div.className = 'parent';
    root.appendChild(div);
    div.appendChild(createContentHidden());
  }

  it('should return false on detached elements', () => {
    const el = document.createElement('div');
    el.innerHTML = 'I am not visible because I am detached!';
    axe.testUtils.flatTreeSetup(el);
    assert.isFalse(isVisibleToScreenReaders(el));
  });

  it('does not find an owner for an element that the grid adds after the first question', () => {
    fixture.innerHTML =
      '<div id="host" aria-hidden="true"><b id="ref">Text</b></div><p aria-owns="ref"></p>' +
      '<div style="display: none"><i>Text</i></div>';
    fixture.querySelector('#host').attachShadow({ mode: 'open' });
    axe.testUtils.flatTreeSetup(fixture);
    assert.isFalse(isVisibleToScreenReaders(fixture.querySelector('i')));
    axe.commons.dom.createGrid();
    assert.isFalse(isVisibleToScreenReaders(fixture.querySelector('b')));
  });

  it('should return true on body', () => {
    axe.testUtils.flatTreeSetup(document.body);
    const actual = isVisibleToScreenReaders(document.body);
    assert.isTrue(actual);
  });

  it('should return true on html', () => {
    axe.testUtils.flatTreeSetup(document.documentElement);
    const actual = isVisibleToScreenReaders(document.documentElement);
    assert.isTrue(actual);
  });

  for (const root of [document.documentElement, document.body]) {
    it(`should ignore aria-hidden on ${root.localName}`, () => {
      root.setAttribute('aria-hidden', 'true');
      try {
        fixture.innerHTML = html`
          <p id="visible">Visible</p>
          <div aria-hidden="true"><p id="hidden">Hidden</p></div>
        `;
        axe.testUtils.flatTreeSetup(document.documentElement);
        assert.isTrue(
          isVisibleToScreenReaders(fixture.querySelector('#visible'))
        );
        assert.isFalse(
          isVisibleToScreenReaders(fixture.querySelector('#hidden'))
        );
      } finally {
        root.removeAttribute('aria-hidden');
      }
    });
  }

  it('should return true for visible element', () => {
    const vNode = queryFixture('<div id="target">Visible</div>');
    assert.isTrue(isVisibleToScreenReaders(vNode));
  });

  it('should return true for visible area element', () => {
    const vNode = queryFixture(html`
      <map name="map">
        <area id="target" href="#" />
      </map>
      <img usemap="#map" src="img.png" />
    `);
    assert.isTrue(isVisibleToScreenReaders(vNode));
  });

  it('should return false if `aria-hidden` is set', () => {
    const vNode = queryFixture(
      '<div id="target" aria-hidden="true">Hidden from screen readers</div>'
    );
    assert.isFalse(isVisibleToScreenReaders(vNode));
  });

  describe('aria-owns', () => {
    it('should return true if a visible element owns an element in an aria-hidden parent', () => {
      const vNode = queryFixture(html`
        <ul aria-owns="target"></ul>
        <div aria-hidden="true"><li id="target">Hello world</li></div>
      `);
      assert.isTrue(isVisibleToScreenReaders(vNode));
      assert.isFalse(isVisibleToScreenReaders(vNode.parent));
    });

    it('should return true for a descendant of the owned element', () => {
      const vNode = queryFixture(html`
        <div aria-hidden="true">
          <div id="owned"><b id="target">Hello world</b></div>
        </div>
        <div aria-owns="other owned"></div>
      `);
      assert.isTrue(isVisibleToScreenReaders(vNode));
    });

    it('should return true if the owner is owned out of an aria-hidden parent itself', () => {
      const vNode = queryFixture(html`
        <div aria-owns="owner"></div>
        <div aria-hidden="true"><div id="owner" aria-owns="target"></div></div>
        <div aria-hidden="true"><div id="target">Hello world</div></div>
      `);
      assert.isTrue(isVisibleToScreenReaders(vNode));
    });

    for (const owner of [
      '<button aria-owns="target"></button>',
      '<div role="button" aria-owns="target"></div>',
      '<meter aria-owns="target"></meter>',
      '<select aria-owns="target"></select>',
      '<div contenteditable><p aria-owns="target"></p></div>'
    ]) {
      it(`should return true if the owner is ${owner}`, () => {
        const vNode = queryFixture(html`
          ${owner}
          <div aria-hidden="true"><div id="target">Hello world</div></div>
        `);
        assert.isTrue(isVisibleToScreenReaders(vNode));
      });
    }

    it('should return true in a shadow tree', () => {
      fixture.innerHTML = '<div id="host"></div>';
      const root = fixture.firstChild.attachShadow({ mode: 'open' });
      root.innerHTML = html`
        <div aria-owns="target"></div>
        <div aria-hidden="true"><div id="target">Hello world</div></div>
      `;
      axe.testUtils.flatTreeSetup(fixture);
      assert.isTrue(isVisibleToScreenReaders(root.querySelector('#target')));
    });

    it('should return true for an owned element of a visible parent if the owner is hidden', () => {
      const vNode = queryFixture(html`
        <div hidden aria-owns="target"></div>
        <div id="target">Hello world</div>
      `);
      assert.isTrue(isVisibleToScreenReaders(vNode));
    });

    for (const [name, content] of Object.entries({
      'the owned element has aria-hidden':
        '<div aria-owns="target"></div><div id="target" aria-hidden="true"></div>',
      'an ancestor is hidden for everyone':
        '<div aria-owns="target"></div><div hidden><div aria-hidden="true"><div id="target"></div></div></div>',
      'an ancestor is inert':
        '<div aria-owns="target"></div><div inert><div aria-hidden="true"><div id="target"></div></div></div>',
      'the owner has aria-hidden':
        '<div aria-owns="target" aria-hidden="true"></div><div aria-hidden="true"><div id="target"></div></div>',
      'the owner is hidden for everyone':
        '<div aria-owns="target" hidden></div><div aria-hidden="true"><div id="target"></div></div>',
      'the owner cannot have children':
        '<input aria-owns="target"><div role="img" aria-owns="target"></div><div aria-hidden="true"><div id="target"></div></div>',
      'the owner is editable':
        '<div contenteditable aria-owns="target"></div><div aria-hidden="true"><div id="target"></div></div>',
      'the owner has role=textbox':
        '<div role="textbox" aria-owns="target"></div><div aria-hidden="true"><div id="target"></div></div>',
      'the owner is a map or an option':
        '<map aria-owns="target"></map><select size="2"><option aria-owns="target"></option></select><div aria-hidden="true"><div id="target"></div></div>',
      'the owner is inside the owned element':
        '<div aria-hidden="true"><div id="target"><div aria-owns="target"></div></div></div>',
      'elements own each other':
        '<div aria-hidden="true"><div id="target" aria-owns="other"></div><div id="other" aria-owns="target"></div></div>'
    })) {
      it(`should return false if ${name}`, () => {
        assert.isFalse(isVisibleToScreenReaders(queryFixture(content)));
      });
    }
  });

  it('should return false if `inert` is set', () => {
    const vNode = queryFixture(
      '<div id="target" inert>Hidden from screen readers</div>'
    );
    assert.isFalse(isVisibleToScreenReaders(vNode));
  });

  it('should return false if `display: none` is set', () => {
    const vNode = queryFixture(
      '<div id="target" style="display: none">Hidden from screen readers</div>'
    );
    assert.isFalse(isVisibleToScreenReaders(vNode));
  });

  it('should return false in a parent with `display: none`', () => {
    const vNode = queryFixture(
      '<div style="display: none"><p><b id="target">Hidden</b></p></div>'
    );
    assert.isFalse(isVisibleToScreenReaders(vNode));
  });

  it('should return true in a parent with `visibility: hidden`', () => {
    const vNode = queryFixture(html`
      <div style="visibility: hidden">
        <p><b id="target" style="visibility: visible">Visible</b></p>
      </div>
    `);
    assert.isTrue(isVisibleToScreenReaders(vNode));
  });

  it('should return true for an `AREA` in a hidden parent and an `IMG` which is visible', () => {
    const vNode = queryFixture(html`
      <div hidden>
        <map name="hidden-map">
          <area id="target" href="#" shape="rect" coords="0,0,9,9" />
        </map>
      </div>
      <img usemap="#hidden-map" alt="" width="9" height="9" />
    `);
    assert.isTrue(isVisibleToScreenReaders(vNode));
  });

  it('should return false if `aria-hidden` is set on parent', () => {
    const vNode = queryFixture(
      '<div aria-hidden="true"><div id="target">Hidden from screen readers</div></div>'
    );
    assert.isFalse(isVisibleToScreenReaders(vNode));
  });

  it('should know how `visibility` works', () => {
    const vNode = queryFixture(html`
      <div style="visibility: hidden;">
        <div id="target" style="visibility: visible;">Hi</div>
      </div>
    `);
    assert.isTrue(isVisibleToScreenReaders(vNode));
  });

  it('returns false for `AREA` without closest `MAP` element', () => {
    const vNode = queryFixture(
      '<area id="target" role="link" shape="circle" coords="130,136,60" aria-label="MDN"/>'
    );
    const actual = isVisibleToScreenReaders(vNode);
    assert.isFalse(actual);
  });

  it('returns false for `AREA` with closest `MAP` with no name attribute', () => {
    const vNode = queryFixture(html`
      <map>
        <area
          id="target"
          role="link"
          shape="circle"
          coords="130,136,60"
          aria-label="MDN"
        />
      </map>
    `);
    const actual = isVisibleToScreenReaders(vNode);
    assert.isFalse(actual);
  });

  it('returns false for `AREA` element that is inside shadowDOM', () => {
    fixture.innerHTML = '<div id="container"></div>';
    const container = fixture.querySelector('#container');
    const shadow = container.attachShadow({ mode: 'open' });
    shadow.innerHTML = html`
      <map name="infographic">
        <area
          id="target"
          role="link"
          shape="circle"
          coords="130,136,60"
          aria-label="MDN"
        />
      </map>
    `;
    axe.testUtils.flatTreeSetup(fixture);

    const target = shadow.querySelector('#target');
    const actual = isVisibleToScreenReaders(target);
    assert.isFalse(actual);
  });

  it('returns false for `AREA` with closest `MAP` with name but not referred by an `IMG` usemap attribute', () => {
    const vNode = queryFixture(html`
      <map name="infographic">
        <area
          id="target"
          role="link"
          shape="circle"
          coords="130,136,60"
          aria-label="MDN"
        />
      </map>
      <img usemap="#infographic-wrong-name" alt="MDN infographic" />
    `);
    const actual = isVisibleToScreenReaders(vNode);
    assert.isFalse(actual);
  });

  it('returns false for `AREA` with `MAP` and used in `IMG` which is not visible', () => {
    const vNode = queryFixture(html`
      <map name="infographic">
        <area
          id="target"
          role="link"
          shape="circle"
          coords="130,136,60"
          aria-label="MDN"
        />
      </map>
      <img usemap="#infographic" alt="MDN infographic" style="display:none" />
    `);
    const actual = isVisibleToScreenReaders(vNode);
    assert.isFalse(actual);
  });

  it('returns true for `AREA` with `MAP` and used in `IMG` which is visible', () => {
    const vNode = queryFixture(html`
      <map name="infographic">
        <area
          id="target"
          role="link"
          shape="circle"
          coords="130,136,60"
          aria-label="MDN"
        />
      </map>
      <img usemap="#infographic" alt="MDN infographic" />
    `);
    const actual = isVisibleToScreenReaders(vNode);
    assert.isTrue(actual);
  });

  it('not hidden: should work when the element is inside shadow DOM', () => {
    let tree, node;
    // shadow DOM v1 - note: v0 is compatible with this code, so no need
    // to specifically test this
    fixture.innerHTML = '<div></div>';
    makeShadowTreeHidden(fixture.firstChild);
    tree = axe.utils.getFlattenedTree(fixture.firstChild);
    node = axe.commons.dom.queryDom(tree, 'input')[0];
    assert.isTrue(isVisibleToScreenReaders(node));
  });

  it('hidden: should work when the element is inside shadow DOM', () => {
    let tree, node;
    // shadow DOM v1 - note: v0 is compatible with this code, so no need
    // to specifically test this
    fixture.innerHTML = '<div style="display:none"></div>';
    makeShadowTreeHidden(fixture.firstChild);
    tree = axe.utils.getFlattenedTree(fixture.firstChild);
    node = axe.commons.dom.queryDom(tree, 'input')[0];
    assert.isFalse(isVisibleToScreenReaders(node));
  });

  it('should work with hidden slotted elements', () => {
    function createContentSlotted() {
      const group = document.createElement('div');
      group.innerHTML =
        '<div id="target" style="display:none;">Stuff<slot></slot></div>';
      return group;
    }
    function makeShadowTree(node) {
      const root = node.attachShadow({ mode: 'open' });
      const div = document.createElement('div');
      root.appendChild(div);
      div.appendChild(createContentSlotted());
    }
    fixture.innerHTML = '<div><p><a>hello</a></p></div>';
    makeShadowTree(fixture.firstChild);
    const tree = axe.utils.getFlattenedTree(fixture.firstChild);
    const vNode = axe.commons.dom.queryDom(tree, 'a')[0];
    assert.isFalse(isVisibleToScreenReaders(vNode));
  });

  describe('SerialVirtualNode', () => {
    it('should return false if `aria-hidden` is set', () => {
      const vNode = new axe.SerialVirtualNode({
        nodeName: 'div',
        attributes: {
          'aria-hidden': true
        }
      });
      assert.isFalse(isVisibleToScreenReaders(vNode));
    });

    it('should return false if `aria-hidden` is set on parent', () => {
      const vNode = new axe.SerialVirtualNode({
        nodeName: 'div'
      });
      const parentVNode = new axe.SerialVirtualNode({
        nodeName: 'div',
        attributes: {
          'aria-hidden': true
        }
      });
      parentVNode.children = [vNode];
      vNode.parent = parentVNode;
      assert.isFalse(isVisibleToScreenReaders(vNode));
    });

    it('should return false if `inert` is set', () => {
      const vNode = new axe.SerialVirtualNode({
        nodeName: 'div',
        attributes: {
          inert: true
        }
      });
      assert.isFalse(isVisibleToScreenReaders(vNode));
    });

    it('should return false if `inert` is set on parent', () => {
      const vNode = new axe.SerialVirtualNode({
        nodeName: 'div'
      });
      const parentVNode = new axe.SerialVirtualNode({
        nodeName: 'div',
        attributes: {
          inert: true
        }
      });
      parentVNode.children = [vNode];
      vNode.parent = parentVNode;
      assert.isFalse(isVisibleToScreenReaders(vNode));
    });
  });
});
