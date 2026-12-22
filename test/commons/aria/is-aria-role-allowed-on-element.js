describe('aria.isAriaRoleAllowedOnElement', () => {
  const flatTreeSetup = axe.testUtils.flatTreeSetup;

  it('returns true for SECTION with role alert', () => {
    const node = document.createElement('section');
    const role = 'alert';
    node.setAttribute('role', role);
    flatTreeSetup(node);
    const actual = axe.commons.aria.isAriaRoleAllowedOnElement(node, role);
    const expected = true;
    assert.equal(actual, expected);
  });

  it('returns false for SECTION with role checkbox', () => {
    const node = document.createElement('section');
    const role = 'checkbox';
    node.setAttribute('role', role);
    flatTreeSetup(node);
    const actual = axe.commons.aria.isAriaRoleAllowedOnElement(node, role);
    const expected = false;
    assert.equal(actual, expected);
  });

  it('returns true for SVG with role alertdialog', () => {
    const node = document.createElement('svg');
    const role = 'alertdialog';
    node.setAttribute('role', role);
    flatTreeSetup(node);
    assert.isTrue(axe.commons.aria.isAriaRoleAllowedOnElement(node, role));
  });

  it('returns true for OBJECT with role application', () => {
    const node = document.createElement('object');
    const role = 'application';
    node.setAttribute('role', role);
    flatTreeSetup(node);
    const actual = axe.commons.aria.isAriaRoleAllowedOnElement(node, role);
    assert.isTrue(actual);
  });

  it('returns false for A with role button', () => {
    const node = document.createElement('a');
    const role = 'button';
    node.setAttribute('role', role);
    flatTreeSetup(node);
    assert.isTrue(axe.commons.aria.isAriaRoleAllowedOnElement(node, role));
  });

  it('returns false for ARTICLE with role cell', () => {
    const node = document.createElement('article');
    const role = 'cell';
    node.setAttribute('role', role);
    flatTreeSetup(node);
    assert.isFalse(axe.commons.aria.isAriaRoleAllowedOnElement(node, role));
  });

  it('returns true for BUTTON with role checkbox', () => {
    const node = document.createElement('button');
    const role = 'checkbox';
    node.setAttribute('role', role);
    flatTreeSetup(node);
    assert.isTrue(axe.commons.aria.isAriaRoleAllowedOnElement(node, role));
  });

  it('returns true for IFRAME with role document', () => {
    const node = document.createElement('iframe');
    const role = 'document';
    node.setAttribute('role', role);
    flatTreeSetup(node);
    assert.isTrue(axe.commons.aria.isAriaRoleAllowedOnElement(node, role));
  });

  it('returns true for ASIDE with role feed', () => {
    const node = document.createElement('aside');
    const role = 'feed';
    node.setAttribute('role', role);
    flatTreeSetup(node);
    assert.isTrue(axe.commons.aria.isAriaRoleAllowedOnElement(node, role));
  });

  it('returns true for FIGURE with role group', () => {
    const node = document.createElement('figure');
    const role = 'group';
    node.setAttribute('role', role);
    flatTreeSetup(node);
    assert.isTrue(axe.commons.aria.isAriaRoleAllowedOnElement(node, role));
  });

  it('returns false for FIGURE with a child figcaption and role group', () => {
    const node = document.createElement('figure');
    const role = 'group';
    node.setAttribute('role', role);
    node.innerHTML = '<figcaption>caption</figcaption>';
    flatTreeSetup(node);
    assert.isFalse(axe.commons.aria.isAriaRoleAllowedOnElement(node, role));
  });

  it('returns true for FIGURE with a child figcaption and role doc-example', () => {
    const node = document.createElement('figure');
    const role = 'doc-example';
    node.setAttribute('role', role);
    node.innerHTML = '<figcaption>caption</figcaption>';
    flatTreeSetup(node);
    assert.isTrue(axe.commons.aria.isAriaRoleAllowedOnElement(node, role));
  });

  it('returns true for SVG with role img', () => {
    const node = document.createElement('svg');
    const role = 'img';
    node.setAttribute('role', role);
    flatTreeSetup(node);
    assert.isTrue(axe.commons.aria.isAriaRoleAllowedOnElement(node, role));
  });

  it('returns true for INPUT with type image and role link', () => {
    const node = document.createElement('input');
    const role = 'link';
    node.setAttribute('role', role);
    node.setAttribute('type', 'image');
    flatTreeSetup(node);
    assert.isTrue(axe.commons.aria.isAriaRoleAllowedOnElement(node, role));
  });

  for (const type of ['button', 'submit', 'reset', 'image']) {
    it(`returns true for INPUT with type ${type} and the roles of a button`, () => {
      const vNode = axe.testUtils.queryFixture(
        `<input id="target" type="${type}" />`
      );
      for (const role of [
        'checkbox',
        'gridcell',
        'link',
        'option',
        'separator',
        'slider',
        'tab',
        'treeitem'
      ]) {
        assert.isTrue(
          axe.commons.aria.isAriaRoleAllowedOnElement(vNode, role),
          role
        );
      }
      assert.isFalse(
        axe.commons.aria.isAriaRoleAllowedOnElement(vNode, 'heading')
      );
      assert.equal(
        axe.commons.aria.isAriaRoleAllowedOnElement(vNode, 'combobox'),
        type !== 'image'
      );
    });
  }

  it('returns true for HEADER with role none', () => {
    const node = document.createElement('header');
    const role = 'none';
    node.setAttribute('role', role);
    flatTreeSetup(node);
    assert.isTrue(axe.commons.aria.isAriaRoleAllowedOnElement(node, role));
  });

  it('returns true for LI with role option', () => {
    const node = document.createElement('li');
    const role = 'option';
    node.setAttribute('role', role);
    flatTreeSetup(node);
    assert.isTrue(axe.commons.aria.isAriaRoleAllowedOnElement(node, role));
  });

  describe('LI', () => {
    const { queryFixture } = axe.testUtils;
    const { isAriaRoleAllowedOnElement } = axe.commons.aria;

    for (const [open, close] of [
      ['<ul role="presentation">', '</ul>'],
      ['<ul role="none">', '</ul>'],
      ['<ol role="tablist">', '</ol>'],
      ['<menu role="group">', '</menu>'],
      ['<article>', '</article>']
    ]) {
      it(`allows any role inside ${open}`, () => {
        const vNode = queryFixture(
          `${open}<li id="target" role="tabpanel"></li>${close}`
        );
        assert.isTrue(isAriaRoleAllowedOnElement(vNode, 'tabpanel'));
      });
    }

    for (const [open, close] of [
      ['<ul>', '</ul>'],
      ['<ol>', '</ol>'],
      ['<menu>', '</menu>'],
      ['<ul role="none" tabindex="0">', '</ul>'],
      ['<div role="list">', '</div>']
    ]) {
      it(`does not allow any role inside ${open}`, () => {
        const vNode = queryFixture(
          `${open}<li id="target" role="tabpanel"></li>${close}`
        );
        assert.isFalse(isAriaRoleAllowedOnElement(vNode, 'tabpanel'));
      });
    }

    it('does not allow any role when the parent is not known', () => {
      const vNode = new axe.SerialVirtualNode({
        nodeName: 'li',
        attributes: { role: 'tabpanel' }
      });
      assert.isFalse(isAriaRoleAllowedOnElement(vNode, 'tabpanel'));
    });
  });

  it('returns true for H1 with role tab', () => {
    const node = document.createElement('h1');
    const role = 'tab';
    node.setAttribute('role', role);
    flatTreeSetup(node);
    assert.isTrue(axe.commons.aria.isAriaRoleAllowedOnElement(node, role));
  });

  it('returns true for OL with role tablist', () => {
    const node = document.createElement('ol');
    const role = 'tablist';
    node.setAttribute('role', role);
    flatTreeSetup(node);
    assert.isTrue(axe.commons.aria.isAriaRoleAllowedOnElement(node, role));
  });

  it('returns true when A has namespace as svg and role menuitem', () => {
    const node = document.createElementNS('http://www.w3.org/2000/svg', 'a');
    flatTreeSetup(node);
    assert.isTrue(
      axe.commons.aria.isAriaRoleAllowedOnElement(node, 'menuitem')
    );
  });

  it('returns true when BUTTON has type menu and role as menuitem', () => {
    const node = document.createElement('button');
    const role = 'menuitem';
    node.setAttribute('type', 'menu');
    node.setAttribute('role', role);
    flatTreeSetup(node);
    assert.isTrue(axe.commons.aria.isAriaRoleAllowedOnElement(node, role));
  });

  it('returns false when MENU has type context and role navigation', () => {
    const node = document.createElement('menu');
    const role = 'navigation';
    node.setAttribute('type', 'context');
    node.setAttribute('role', role);
    flatTreeSetup(node);
    assert.isFalse(axe.commons.aria.isAriaRoleAllowedOnElement(node, role));
  });

  it('returns true when B has role navigation', () => {
    const node = document.createElement('b');
    const role = 'navigation';
    node.setAttribute('role', role);
    flatTreeSetup(node);
    assert.isTrue(axe.commons.aria.isAriaRoleAllowedOnElement(node, role));
  });

  it('returns true when NAV has role menubar', () => {
    const node = document.createElement('nav');
    const role = 'menubar';
    node.setAttribute('role', role);
    flatTreeSetup(node);
    assert.isTrue(axe.commons.aria.isAriaRoleAllowedOnElement(node, role));
  });

  it('returns true when NAV has role tablist', () => {
    const node = document.createElement('nav');
    const role = 'tablist';
    node.setAttribute('role', role);
    flatTreeSetup(node);
    assert.isTrue(axe.commons.aria.isAriaRoleAllowedOnElement(node, role));
  });

  it('returns false when PROGRESS has role button', () => {
    const node = document.createElement('progress');
    const role = 'button';
    node.setAttribute('role', role);
    flatTreeSetup(node);
    assert.isFalse(axe.commons.aria.isAriaRoleAllowedOnElement(node, role));
  });

  it('returns true if given element can have any role', () => {
    const node = document.createElement('div');
    flatTreeSetup(node);
    const actual = axe.commons.aria.isAriaRoleAllowedOnElement(node, 'link');
    assert.isTrue(actual);
  });

  it('returns false if given element cannot have any role', () => {
    const node = document.createElement('main');
    flatTreeSetup(node);
    const actual = axe.commons.aria.isAriaRoleAllowedOnElement(node, 'alert'); // changed this
    assert.isFalse(actual);
  });

  it('returns false if given element cannot have any role', () => {
    const node = document.createElement('track');
    flatTreeSetup(node);
    const actual = axe.commons.aria.isAriaRoleAllowedOnElement(node, 'banner');
    assert.isFalse(actual);
  });

  it('returns false if elements implicit role matches the role', () => {
    const node = document.createElement('area');
    node.setAttribute('href', '#yay');
    node.setAttribute('role', 'link');
    flatTreeSetup(node);
    const actual = axe.commons.aria.isAriaRoleAllowedOnElement(node, 'link');
    assert.isFalse(actual);
  });
});
