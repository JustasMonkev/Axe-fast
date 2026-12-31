describe('aria-required-children', () => {
  const html = axe.testUtils.html;
  const fixture = document.getElementById('fixture');
  const checkContext = axe.testUtils.MockCheckContext();
  const checkSetup = axe.testUtils.checkSetup;
  const requiredChildrenCheck = axe.testUtils.getCheckEvaluate(
    'aria-required-children'
  );

  afterEach(() => {
    checkContext.reset();
  });

  it('should detect missing sole required child', () => {
    const params = checkSetup(
      '<div role="list" id="target"><p>Nothing here.</p></div>'
    );

    assert.isFalse(requiredChildrenCheck.apply(checkContext, params));
    assert.deepEqual(checkContext._data, ['listitem']);
  });

  it('should not read actions when every child has a required role', () => {
    const params = checkSetup(html`
      <div id="target" role="list">
        <div role="listitem">Item</div>
      </div>
    `);
    Object.defineProperty(
      fixture.querySelector('[role="listitem"]'),
      'ariaActionsElements',
      {
        get() {
          throw new Error('Unexpected actions lookup');
        }
      }
    );

    assert.isTrue(requiredChildrenCheck.apply(checkContext, params));
  });

  it('should reject a disabled native widget alongside a list item', () => {
    const params = checkSetup(
      html`<div id="target" role="list">
        <input type="file" disabled />
        <div role="listitem">Item</div>
      </div>`
    );

    assert.isFalse(requiredChildrenCheck.apply(checkContext, params));
    assert.deepEqual(checkContext._data, {
      messageKey: 'unallowed',
      values: 'input'
    });
  });

  it('should detect missing sole required child in shadow tree', () => {
    fixture.innerHTML = '<div id="target" role="list"></div>';

    const target = document.querySelector('#target');
    const shadowRoot = target.attachShadow({ mode: 'open' });
    shadowRoot.innerHTML = '<p>Nothing here.</p>';

    axe.testUtils.flatTreeSetup(fixture);
    const virtualTarget = axe.utils.getNodeFromTree(target);

    const params = [target, undefined, virtualTarget];
    assert.isFalse(requiredChildrenCheck.apply(checkContext, params));
    assert.deepEqual(checkContext._data, ['listitem']);
  });

  it('should detect multiple missing required children when one required', () => {
    const params = checkSetup(
      '<div role="grid" id="target"><p>Nothing here.</p></div>'
    );

    assert.isFalse(requiredChildrenCheck.apply(checkContext, params));
    assert.deepEqual(checkContext._data, ['rowgroup', 'row']);
  });

  it('should detect missing multiple required children in shadow tree when one required', () => {
    fixture.innerHTML = '<div role="grid" id="target"></div>';

    const target = document.querySelector('#target');
    const shadowRoot = target.attachShadow({ mode: 'open' });
    shadowRoot.innerHTML = '<p>Nothing here.</p>';

    axe.testUtils.flatTreeSetup(fixture);
    const virtualTarget = axe.utils.getNodeFromTree(target);

    const params = [target, undefined, virtualTarget];
    assert.isFalse(requiredChildrenCheck.apply(checkContext, params));
    assert.deepEqual(checkContext._data, ['rowgroup', 'row']);
  });

  it('should pass all existing required children when all required', () => {
    const params = checkSetup(
      html`<div id="target" role="menu">
        <li role="none"></li>
        <li role="menuitem">Item 1</li>
        <div role="menuitemradio">Item 2</div>
        <div role="menuitemcheckbox">Item 3</div>
      </div>`
    );
    assert.isTrue(requiredChildrenCheck.apply(checkContext, params));
  });

  it('should return undefined when element is empty and is in reviewEmpty options', () => {
    const params = checkSetup('<div role="list" id="target"></div>', {
      reviewEmpty: ['list']
    });
    assert.isUndefined(requiredChildrenCheck.apply(checkContext, params));
  });

  it('should return false when children do not have correct role and is in reviewEmpty options', () => {
    const params = checkSetup(
      '<div role="list" id="target"><div role="menuitem"></div></div>',
      { reviewEmpty: ['list'] }
    );
    assert.isFalse(requiredChildrenCheck.apply(checkContext, params));
  });

  it('should return false when owned children do not have correct role and is in reviewEmpty options', () => {
    const params = checkSetup(
      '<div role="list" id="target" aria-owns="ownedchild"></div><div id="ownedchild" role="menuitem"></div>',
      { reviewEmpty: ['list'] }
    );
    assert.isFalse(requiredChildrenCheck.apply(checkContext, params));
  });

  it('should fail when list does not have required children listitem', () => {
    const params = checkSetup(
      '<div id="target" role="list"><span>Item 1</span></div>'
    );
    assert.isFalse(requiredChildrenCheck.apply(checkContext, params));

    assert.deepEqual(checkContext._data, ['listitem']);
  });

  it('should pass when missing required children but aria-busy', () => {
    const params = checkSetup(
      '<div id="target" role="list" aria-busy="true"><span>Item 1</span></div>'
    );
    assert.isTrue(requiredChildrenCheck.apply(checkContext, params));

    assert.deepEqual(checkContext._data, { messageKey: 'aria-busy' });
  });

  it('should treat aria-busy="false" as not aria-busy', () => {
    const params = checkSetup(
      '<div id="target" role="list" aria-busy="false"><span>Item 1</span></div>'
    );
    assert.isFalse(requiredChildrenCheck.apply(checkContext, params));
  });

  it('should treat valueless aria-busy as not aria-busy', () => {
    const params = checkSetup(
      '<div id="target" role="list" aria-busy><span>Item 1</span></div>'
    );
    assert.isFalse(requiredChildrenCheck.apply(checkContext, params));
  });

  it('should fail list with an unallowed child', () => {
    const params = checkSetup(html`
      <div id="target" role="list"><div role="tabpanel"></div></div>
    `);
    assert.isFalse(requiredChildrenCheck.apply(checkContext, params));

    assert.deepEqual(checkContext._data, {
      messageKey: 'unallowed',
      values: '[role=tabpanel]'
    });
  });

  it('should fail list with an unallowed child but show a custom message, even if aria-busy="true"', () => {
    const params = checkSetup(html`
      <div id="target" role="list" aria-busy="true">
        <div role="tabpanel"></div>
      </div>
    `);
    assert.isFalse(requiredChildrenCheck.apply(checkContext, params));

    assert.deepEqual(checkContext._data, {
      messageKey: 'aria-busy-fail',
      values: '[role=tabpanel]'
    });
  });

  it('should fail when list has intermediate child with role that is not a required role', () => {
    const params = checkSetup(
      '<div id="target" role="list"><div role="tabpanel"><div role="listitem">List item 1</div></div></div>'
    );
    assert.isFalse(requiredChildrenCheck.apply(checkContext, params));

    const unallowed = axe.commons.dom.queryDom(
      axe._tree,
      '[role="tabpanel"]'
    )[0];
    assert.deepEqual(checkContext._data, {
      messageKey: 'unallowed',
      values: '[role=tabpanel]'
    });
    assert.deepEqual(checkContext._relatedNodes, [unallowed]);
  });

  it('should fail when list has child with global aria attribute but no role', () => {
    const params = checkSetup(
      '<div id="target" role="list"><div aria-live="polite"><div role="listitem">List item 1</div></div></div>'
    );
    assert.isFalse(requiredChildrenCheck.apply(checkContext, params));

    const unallowed = axe.commons.dom.queryDom(
      axe._tree,
      '[aria-live="polite"]'
    )[0];
    assert.deepEqual(checkContext._data, {
      messageKey: 'unallowed',
      values: 'div[aria-live]'
    });
    assert.deepEqual(checkContext._relatedNodes, [unallowed]);
  });

  it('should fail when list has child with tabindex but no role', () => {
    const params = checkSetup(
      '<div id="target" role="list"><div tabindex="0"><div role="listitem">List item 1</div></div></div>'
    );
    assert.isFalse(requiredChildrenCheck.apply(checkContext, params));

    const unallowed = axe.commons.dom.queryDom(axe._tree, '[tabindex="0"]')[0];
    assert.deepEqual(checkContext._data, {
      messageKey: 'unallowed',
      values: 'div[tabindex]'
    });
    assert.deepEqual(checkContext._relatedNodes, [unallowed]);
  });

  it('should explain why a presentational child with tabindex is not allowed', () => {
    const params = checkSetup(html`
      <div id="target" role="grid">
        <div role="presentation" tabindex="-1">
          <div role="row"><div role="columnheader">foo</div></div>
        </div>
      </div>
    `);
    assert.isFalse(requiredChildrenCheck.apply(checkContext, params));

    const unallowed = axe.commons.dom.queryDom(
      axe._tree,
      '[role="presentation"]'
    )[0];
    assert.deepEqual(checkContext._data, {
      messageKey: 'unallowedPresentational',
      values: '[tabindex]'
    });
    assert.deepEqual(checkContext._relatedNodes, [unallowed]);
  });

  it('should explain why a presentational child with a global ARIA attribute is not allowed', () => {
    const params = checkSetup(
      '<div id="target" role="list"><div role="none" aria-live="polite"><div role="listitem">List item 1</div></div></div>'
    );
    assert.isFalse(requiredChildrenCheck.apply(checkContext, params));
    assert.deepEqual(checkContext._data, {
      messageKey: 'unallowedPresentational',
      values: '[aria-live]'
    });
  });

  it('should list presentational children with their attribute when other children are not allowed', () => {
    const params = checkSetup(html`
      <div id="target" role="list">
        <div role="presentation" tabindex="-1">
          <div role="listitem">List item 1</div>
        </div>
        <div role="tabpanel"></div>
      </div>
    `);
    assert.isFalse(requiredChildrenCheck.apply(checkContext, params));
    assert.deepEqual(checkContext._data, {
      messageKey: 'unallowed',
      values: '[role=presentation][tabindex], [role=tabpanel]'
    });
  });

  it('should not blame an attribute for a natively focusable presentational child', () => {
    const params = checkSetup(
      '<div id="target" role="list"><button role="presentation">Hello</button></div>'
    );
    assert.isFalse(requiredChildrenCheck.apply(checkContext, params));
    assert.deepEqual(checkContext._data, {
      messageKey: 'unallowed',
      values: '[role=presentation]'
    });
  });

  it('should not blame tabindex for a natively focusable presentational child', () => {
    const params = checkSetup(
      '<div id="target" role="list"><button role="presentation" tabindex="-1">Hello</button></div>'
    );
    assert.isFalse(requiredChildrenCheck.apply(checkContext, params));
    assert.deepEqual(checkContext._data, {
      messageKey: 'unallowed',
      values: '[role=presentation]'
    });
  });

  it('should not blame a global ARIA attribute for a natively focusable presentational child', () => {
    const params = checkSetup(
      '<div id="target" role="list"><button role="none" aria-label="x">Hello</button></div>'
    );
    assert.isFalse(requiredChildrenCheck.apply(checkContext, params));
    assert.deepEqual(checkContext._data, {
      messageKey: 'unallowed',
      values: '[role=none]'
    });
  });

  it('should remove duplicate unallowed selectors', () => {
    const params = checkSetup(html`
      <div id="target" role="list">
        <div role="tabpanel"></div>
        <div role="listitem">List item 1</div>
        <div role="tabpanel"></div>
      </div>
    `);
    assert.isFalse(requiredChildrenCheck.apply(checkContext, params));

    assert.deepEqual(checkContext._data, {
      messageKey: 'unallowed',
      values: '[role=tabpanel]'
    });
  });

  it('should pass when list has child with aria-hidden', () => {
    const params = checkSetup(html`
      <div id="target" role="list">
        <div aria-hidden="true">Ignore item</div>
        <div role="listitem">List item 1</div>
      </div>
    `);
    assert.isTrue(requiredChildrenCheck.apply(checkContext, params));
  });

  it('should pass when list has child with aria-hidden and is focusable', () => {
    const params = checkSetup(html`
      <div id="target" role="list">
        <div aria-hidden="true" tabindex="0">Ignore item</div>
        <div role="listitem">List item 1</div>
      </div>
    `);
    assert.isTrue(requiredChildrenCheck.apply(checkContext, params));
  });

  it('should fail when nested child with role row does not have required child role cell', () => {
    const params = checkSetup(
      '<div  role="grid"><div role="row" id="target"><span>Item 1</span></div></div>'
    );
    assert.isFalse(requiredChildrenCheck.apply(checkContext, params));

    assert.includeMembers(checkContext._data, ['cell']);
  });

  it('should pass one indirectly aria-owned child when one required', () => {
    const params = checkSetup(
      '<div role="grid" id="target" aria-owns="r"></div><div id="r"><div role="row">Nothing here.</div></div>'
    );
    assert.isTrue(requiredChildrenCheck.apply(checkContext, params));
  });

  it('should not break if aria-owns points to non-existent node', () => {
    const params = checkSetup(
      '<div role="row" id="target" aria-owns="nonexistent"></div>'
    );
    assert.isFalse(requiredChildrenCheck.apply(checkContext, params));
  });

  it('should pass one existing aria-owned child when one required', () => {
    const params = checkSetup(
      '<div role="grid" id="target" aria-owns="r"></div><p id="r" role="row">Nothing here.</p>'
    );
    assert.isTrue(requiredChildrenCheck.apply(checkContext, params));
  });

  it('should fail one existing aria-owned child when an intermediate child with role that is not a required role exists', () => {
    const params = checkSetup(
      '<div id="target" role="list" aria-owns="list"></div><div id="list"><div role="tabpanel"><div role="listitem"></div></div></div>'
    );
    assert.isFalse(requiredChildrenCheck.apply(checkContext, params));
  });

  it('should pass one existing required child when one required (has explicit role of tab)', () => {
    const params = checkSetup(
      '<ul id="target" role="tablist"><li role="tab">Tab 1</li><li role="tab">Tab 2</li></ul>'
    );
    assert.isTrue(requiredChildrenCheck.apply(checkContext, params));
  });

  it('should pass required child roles (grid contains row, which contains cell)', () => {
    const params = checkSetup(
      '<table id="target" role="grid"><tr role="row"><td role="cell">Item 1</td></tr></table>'
    );
    assert.isTrue(requiredChildrenCheck.apply(checkContext, params));
  });

  it('should pass one existing required child when one required', () => {
    const params = checkSetup(
      '<div role="grid" id="target"><p role="row">Nothing here.</p></div>'
    );
    assert.isTrue(requiredChildrenCheck.apply(checkContext, params));
  });

  it('should pass one existing required child when one required because of implicit role', () => {
    const params = checkSetup(
      '<table id="target"><p role="row">Nothing here.</p></table>'
    );
    assert.isTrue(requiredChildrenCheck.apply(checkContext, params));
  });

  it('should pass when a child with an implicit role is present', () => {
    const params = checkSetup(
      '<table role="grid" id="target"><tr><td>Nothing here.</td></tr></table>'
    );
    assert.isTrue(requiredChildrenCheck.apply(checkContext, params));
  });

  it('should pass direct existing required children', () => {
    const params = checkSetup(
      '<div role="list" id="target"><p role="listitem">Nothing here.</p></div>'
    );
    assert.isTrue(requiredChildrenCheck.apply(checkContext, params));
  });

  it('should pass indirect required children', () => {
    const params = checkSetup(
      '<div role="list" id="target"><p><span role="listitem">Nothing here.</span></p></div>'
    );
    assert.isTrue(requiredChildrenCheck.apply(checkContext, params));
  });

  it('should return true when a role has no required owned', () => {
    const params = checkSetup(
      '<div role="listitem" id="target"><p>Nothing here.</p></div>'
    );
    assert.isTrue(requiredChildrenCheck.apply(checkContext, params));
  });

  it('should pass when role allows group and group has required child', () => {
    const params = checkSetup(
      '<div role="menu" id="target"><ul role="group"><li role="menuitem">Menuitem</li></ul></div>'
    );
    assert.isTrue(requiredChildrenCheck.apply(checkContext, params));
  });

  it('should ignore hidden children inside the group', () => {
    const params = checkSetup(html`
      <div role="menu" id="target">
        <ul role="group">
          <li style="display: none">hidden</li>
          <li aria-hidden="true">hidden</li>
          <li style="visibility: hidden" aria-hidden="true">hidden</li>
          <li role="menuitem">Menuitem</li>
        </ul>
      </div>
    `);
    assert.isTrue(requiredChildrenCheck.apply(checkContext, params));
  });

  it('should fail when role allows group and group does not have required child', () => {
    const params = checkSetup(
      '<div role="menu" id="target"><ul role="group"><li>Menuitem</li></ul></div>'
    );
    assert.isFalse(requiredChildrenCheck.apply(checkContext, params));
  });

  it('should fail when role does not allow group', () => {
    const params = checkSetup(
      '<div role="list" id="target"><ul role="group"><li role="listitem">Item</li></ul></div>'
    );
    assert.isFalse(requiredChildrenCheck.apply(checkContext, params));
  });

  it('should pass when role allows rowgroup and rowgroup has required child', () => {
    const params = checkSetup(
      '<div role="table" id="target"><ul role="rowgroup"><li role="row">Row</li></ul></div>'
    );
    assert.isTrue(requiredChildrenCheck.apply(checkContext, params));
  });

  it('should fail when role allows rowgroup and rowgroup does not have required child', () => {
    const params = checkSetup(
      '<div role="table" id="target"><ul role="rowgroup"><li>Row</li></ul></div>'
    );
    assert.isFalse(requiredChildrenCheck.apply(checkContext, params));
  });

  it('should fail when role does not allow rowgroup', () => {
    const params = checkSetup(
      '<div role="listbox" id="target"><ul role="rowgroup"><li role="option">Option</li></ul></div>'
    );
    assert.isFalse(requiredChildrenCheck.apply(checkContext, params));
  });

  it('should pass when a child role requires the parent role as its context', () => {
    for (const role of ['table', 'grid', 'treegrid']) {
      const params = checkSetup(html`
        <div role="${role}" id="target">
          <div role="caption">Caption</div>
          <div role="row"><span role="cell">Cell</span></div>
        </div>
      `);
      assert.isTrue(requiredChildrenCheck.apply(checkContext, params), role);
    }
  });

  it('should pass when a child role requires the parent role as its context in shadow tree', () => {
    const params = checkSetup(html`
      <div role="table" id="target">
        <template shadowrootmode="open">
          <div role="caption">Caption</div>
          <div role="row"><span role="cell">Cell</span></div>
        </template>
      </div>
    `);
    assert.isTrue(requiredChildrenCheck.apply(checkContext, params));
  });

  it('should pass when a caption outside the table is owned with aria-owns', () => {
    const params = checkSetup(html`
      <div role="table" id="target" aria-owns="caption">
        <div role="row"><span role="cell">Cell</span></div>
      </div>
      <div role="caption" id="caption">Caption</div>
    `);
    assert.isTrue(requiredChildrenCheck.apply(checkContext, params));
  });

  it('should fail when the only owned child is a caption', () => {
    const params = checkSetup(html`
      <div role="table" id="target" aria-owns="caption"></div>
      <div role="caption" id="caption">Caption</div>
    `);
    assert.isFalse(requiredChildrenCheck.apply(checkContext, params));
    assert.deepEqual(checkContext._data, ['rowgroup', 'row']);
  });

  it('should fail when a child role does not require the parent role as its context', () => {
    const params = checkSetup(html`
      <div role="list" id="target">
        <div role="caption">Caption</div>
        <div role="listitem">Item</div>
      </div>
    `);
    assert.isFalse(requiredChildrenCheck.apply(checkContext, params));

    assert.deepEqual(checkContext._data, {
      messageKey: 'unallowed',
      values: '[role=caption]'
    });
  });

  it('should fail when the only child is allowed by context but not required', () => {
    const params = checkSetup(html`
      <div role="table" id="target"><div role="caption">Caption</div></div>
    `);
    assert.isFalse(requiredChildrenCheck.apply(checkContext, params));

    assert.deepEqual(checkContext._data, ['rowgroup', 'row']);
  });

  describe('text next to required children', () => {
    const children = {
      list: '<div role="listitem">Item</div>',
      grid: '<div role="row"></div>',
      treegrid: '<div role="row"></div>'
    };

    for (const [role, child] of Object.entries(children)) {
      it(`should fail text in a wrapper in a ${role}`, () => {
        const params = checkSetup(html`
          <div role="${role}" id="target">
            ${child}
            <div role="none"><span>You have no data</span></div>
          </div>
        `);
        assert.isFalse(requiredChildrenCheck.apply(checkContext, params));
        assert.deepEqual(checkContext._data, {
          messageKey: 'unallowed',
          values: 'span > #text'
        });
        const span = axe.utils.querySelectorAll(axe._tree, 'span')[0];
        assert.deepEqual(checkContext._relatedNodes, [span]);
      });

      it(`should fail text directly in a ${role}`, () => {
        const params = checkSetup(
          `<div role="${role}" id="target">Text ${child}</div>`
        );
        assert.isFalse(requiredChildrenCheck.apply(checkContext, params));
        assert.deepEqual(checkContext._data, {
          messageKey: 'unallowed',
          values: '#text'
        });
        assert.deepEqual(checkContext._relatedNodes, []);
      });
    }

    it('should list the text with other unallowed children', () => {
      const params = checkSetup(html`
        <div role="list" id="target">
          <div role="listitem">Item</div>
          <div>Text <b>more</b></div>
          <div tabindex="0">Focusable</div>
        </div>
      `);
      assert.isFalse(requiredChildrenCheck.apply(checkContext, params));
      assert.deepEqual(checkContext._data, {
        messageKey: 'unallowed',
        values: 'div[tabindex], div > #text, b > #text'
      });
    });

    it('should fail text in a wrapper owned with aria-owns', () => {
      const params = checkSetup(html`
        <div role="list" id="target" aria-owns="wrapper">
          <div role="listitem">Item</div>
        </div>
        <div id="wrapper"><span>Text</span></div>
      `);
      assert.isFalse(requiredChildrenCheck.apply(checkContext, params));
      assert.deepEqual(checkContext._data, {
        messageKey: 'unallowed',
        values: 'span > #text'
      });
    });

    for (const attrs of [
      'hidden="until-found"',
      'style="content-visibility: hidden"'
    ]) {
      it(`should pass text in a wrapper with ${attrs}`, () => {
        const params = checkSetup(html`
          <div role="list" id="target">
            <div role="listitem">Item</div>
            <div ${attrs}>Text</div>
          </div>
        `);
        assert.isTrue(requiredChildrenCheck.apply(checkContext, params));
      });
    }

    for (const display of ['inline', 'contents', 'table', 'table-row']) {
      it(`should fail text in a wrapper with display ${display} which ignores content-visibility`, () => {
        const params = checkSetup(html`
          <div role="list" id="target">
            <div role="listitem">Item</div>
            <div style="content-visibility: hidden; display: ${display}">
              Text
            </div>
          </div>
        `);
        assert.isFalse(requiredChildrenCheck.apply(checkContext, params));
      });
    }

    it('should pass text in a graphic owned with aria-owns', () => {
      const params = checkSetup(html`
        <div role="grid" id="target" aria-owns="graphic">
          <div role="row"></div>
        </div>
        <canvas id="graphic">Text</canvas>
      `);
      assert.isTrue(requiredChildrenCheck.apply(checkContext, params));
    });

    it('should fail text in a custom element with an open shadow root', () => {
      const params = checkSetup(createShadowItem('open', '<slot></slot>'));
      assert.isFalse(requiredChildrenCheck.apply(checkContext, params));
    });

    it('should pass text in a custom element with a closed shadow root', () => {
      const params = checkSetup(
        createShadowItem('closed', '<div role="listitem"><slot></slot></div>')
      );
      assert.isTrue(requiredChildrenCheck.apply(checkContext, params));
    });

    function createShadowItem(mode, content) {
      const list = document.createElement('div');
      list.id = 'target';
      list.setAttribute('role', 'list');
      list.innerHTML =
        '<div role="listitem">Item</div><shadow-item>Text</shadow-item>';
      list.lastChild.attachShadow({ mode }).innerHTML = content;
      return list;
    }

    for (const [role, childRole] of [
      ['table', 'row'],
      ['menu', 'menuitem'],
      ['listbox', 'option']
    ]) {
      it(`should pass text in a ${role}`, () => {
        const params = checkSetup(html`
          <div role="${role}" id="target">
            <div>Label</div>
            <div role="${childRole}"></div>
          </div>
        `);
        assert.isTrue(requiredChildrenCheck.apply(checkContext, params));
      });
    }

    it('should pass text that names or describes the element', () => {
      const params = checkSetup(html`
        <div
          role="grid"
          id="target"
          aria-labelledby="label"
          aria-describedby="description"
        >
          <div id="label">Label</div>
          <div id="description"><span>Description</span></div>
          <div role="row"></div>
        </div>
      `);
      assert.isTrue(requiredChildrenCheck.apply(checkContext, params));
    });

    it('should pass text in a rowgroup', () => {
      const params = checkSetup(html`
        <div role="grid" id="target">
          <div role="rowgroup">
            Text
            <div role="row"></div>
          </div>
        </div>
      `);
      assert.isTrue(requiredChildrenCheck.apply(checkContext, params));
    });

    it('should pass text when aria-busy', () => {
      const params = checkSetup(html`
        <div role="grid" id="target" aria-busy="true">
          <div role="row"></div>
          <div>Loading</div>
        </div>
      `);
      assert.isTrue(requiredChildrenCheck.apply(checkContext, params));
    });

    it('should pass text that is owned by another element', () => {
      const params = checkSetup(html`
        <div role="grid" id="target">
          <div role="row"></div>
          <div id="status">Loading</div>
        </div>
        <div role="group" aria-owns="status"></div>
      `);
      assert.isTrue(requiredChildrenCheck.apply(checkContext, params));
    });

    for (const [name, content] of [
      ['hidden text', '<div aria-hidden="true">Text</div><i hidden>Text</i>'],
      ['blank text', '<div>&nbsp; &#8203;</div>'],
      ['separators', '<span>/</span> | &bull; &rarr;'],
      ['Latin-1 symbols', '<span>&raquo;</span> &middot; &times; &deg;'],
      ['emoji', '<span>&#127881;</span>'],
      ['private use characters', '<i>&#xe001;</i>'],
      ['graphics', '<svg><title>Text</title></svg><canvas>Text</canvas>'],
      ['comments and styles', '<!-- Text --><style>.a {}</style>']
    ]) {
      it(`should pass with ${name}`, () => {
        const params = checkSetup(
          `<div role="list" id="target"><div role="listitem">Item</div>${content}</div>`
        );
        assert.isTrue(requiredChildrenCheck.apply(checkContext, params));
      });
    }
  });

  it('should pass when an unallowed child is an action of a required child', () => {
    const params = checkSetup(html`
      <div role="tablist" id="target">
        <div role="tab" aria-actions="close more">Tab</div>
        <div><button id="close">Close</button></div>
        <div role="menu" id="more"></div>
      </div>
    `);
    assert.isTrue(requiredChildrenCheck.apply(checkContext, params));
  });

  it('should fail when an unallowed child is not an action of a required child', () => {
    const params = checkSetup(html`
      <div role="tablist" id="target" aria-actions="button1">
        <div role="tab" aria-actions="button2">Tab</div>
        <button id="button1">Button</button>
        <button id="button2">Button</button>
      </div>
      <div aria-actions="button1"></div>
    `);
    assert.isFalse(requiredChildrenCheck.apply(checkContext, params));
    const button1 = axe.utils.querySelectorAll(axe._tree, '#button1')[0];
    assert.deepEqual(checkContext._relatedNodes, [button1]);
  });

  it('should fail when an action of a required child is not a control', () => {
    const params = checkSetup(html`
      <div role="tablist" id="target">
        <div role="tab" aria-actions="actions">Tab</div>
        <div role="group" id="actions"><button>Button</button></div>
      </div>
    `);
    assert.isFalse(requiredChildrenCheck.apply(checkContext, params));
  });

  it('should ignore aria-actions on a child without a DOM node', () => {
    const vNode = new axe.SerialVirtualNode({
      nodeName: 'div',
      attributes: { role: 'tablist' }
    });
    const child = new axe.SerialVirtualNode({
      nodeName: 'div',
      attributes: { role: 'tab', 'aria-actions': 'close' }
    });
    vNode.children = [child];
    assert.isTrue(requiredChildrenCheck.call(checkContext, null, {}, vNode));
  });

  describe('when children are owned by another element', () => {
    it('should pass when unallowed children are owned by a row', () => {
      const params = checkSetup(html`
        <div role="grid" id="target">
          <div role="columnheader" id="header">Corner</div>
          <div role="row" aria-owns="header"></div>
          <div role="row" aria-owns="cell1 cell2"></div>
          <div role="none">
            <div role="gridcell" id="cell1">1</div>
            <div role="gridcell" id="cell2">2</div>
          </div>
        </div>
      `);
      assert.isTrue(requiredChildrenCheck.apply(checkContext, params));
    });

    it('should pass when a wrapper of an unallowed child is owned', () => {
      const params = checkSetup(html`
        <div role="list" id="target">
          <div role="listitem">Item</div>
          <div id="wrapper"><button>Button</button></div>
        </div>
        <div role="group" aria-owns="wrapper"></div>
      `);
      assert.isTrue(requiredChildrenCheck.apply(checkContext, params));
    });

    it('should fail when only some of the unallowed children are owned', () => {
      const params = checkSetup(html`
        <div role="grid" id="target">
          <div role="row" aria-owns="cell"></div>
          <div role="gridcell" id="cell">1</div>
          <div role="columnheader">2</div>
        </div>
      `);
      assert.isFalse(requiredChildrenCheck.apply(checkContext, params));
      assert.deepEqual(checkContext._data, {
        messageKey: 'unallowed',
        values: '[role=columnheader]'
      });
    });

    it('should fail when the element also owns the unallowed child', () => {
      const params = checkSetup(html`
        <div role="list" id="target" aria-owns="button">
          <div role="listitem">Item</div>
        </div>
        <button id="button">Button</button>
        <div role="group" aria-owns="button"></div>
      `);
      assert.isFalse(requiredChildrenCheck.apply(checkContext, params));
    });

    it('should fail a child without a role that has aria-owns', () => {
      const params = checkSetup(html`
        <div role="menu" id="target">
          <div role="menuitem">Item</div>
          <span aria-owns="submenu"></span>
        </div>
        <div role="menu" id="submenu"><div role="menuitem">Item</div></div>
      `);
      assert.isFalse(requiredChildrenCheck.apply(checkContext, params));
      assert.deepEqual(checkContext._data, {
        messageKey: 'unallowed',
        values: 'span[aria-owns]'
      });
    });

    for (const [name, owner] of [
      ['is hidden', '<div aria-hidden="true" aria-owns="button"></div>'],
      ['is an input', '<input aria-owns="button" />'],
      ['is an hr', '<hr aria-owns="button" />'],
      ['is an iframe', '<iframe aria-owns="button"></iframe>'],
      ['is a progress', '<progress aria-owns="button"></progress>'],
      ['has role=img', '<div role="img" aria-owns="button"></div>'],
      ['has role=textbox', '<div role="textbox" aria-owns="button"></div>'],
      ['is editable', '<div contenteditable aria-owns="button"></div>'],
      ['owns a different element', '<div aria-owns="other"></div>']
    ]) {
      it(`should fail when the other owner ${name}`, () => {
        const params = checkSetup(html`
          <div role="list" id="target">
            <div role="listitem">Item</div>
            <button id="button">Button</button>
          </div>
          ${owner}
        `);
        assert.isFalse(requiredChildrenCheck.apply(checkContext, params));
      });
    }

    for (const [role, childRole] of [
      ['menu', 'menuitem'],
      ['listbox', 'option'],
      ['tree', 'treeitem']
    ]) {
      it(`should fail when a group in the ${role} owns the unallowed child`, () => {
        const params = checkSetup(html`
          <div role="${role}" id="target">
            <div role="group" aria-owns="button">
              <div role="${childRole}">Item</div>
            </div>
            <button id="button">Button</button>
          </div>
        `);
        assert.isFalse(requiredChildrenCheck.apply(checkContext, params));
        assert.deepEqual(checkContext._data, {
          messageKey: 'unallowed',
          values: 'button'
        });
      });
    }

    it('should fail when only elementInternals own the unallowed child', () => {
      const params = checkSetup(html`
        <div role="list" id="target">
          <div role="listitem">Item</div>
          <button id="button">Button</button>
        </div>
        <testutils-element with-aria-owns="button"></testutils-element>
      `);
      assert.isFalse(requiredChildrenCheck.apply(checkContext, params));
    });

    it('should fail the second element with an owned ID', () => {
      const params = checkSetup(html`
        <div role="group" aria-owns="button"></div>
        <button id="button">Button</button>
        <div role="list" id="target">
          <div role="listitem">Item</div>
          <button id="button">Button</button>
        </div>
      `);
      assert.isFalse(requiredChildrenCheck.apply(checkContext, params));
    });

    it('should fail when the owner is inside the unallowed child', () => {
      const params = checkSetup(html`
        <div role="list" id="target">
          <div role="listitem">Item</div>
          <div role="group" id="group"><div aria-owns="group"></div></div>
        </div>
      `);
      assert.isFalse(requiredChildrenCheck.apply(checkContext, params));
    });

    it('should return undefined when all required children are owned', () => {
      const params = checkSetup(html`
        <div role="listbox" id="owner" aria-owns="option2 option3">
          <div role="option">Option 1</div>
        </div>
        <div role="listbox" id="target">
          <div role="option" id="option2">Option 2</div>
          <div role="option" id="option3">Option 3</div>
        </div>
      `);
      assert.isUndefined(requiredChildrenCheck.apply(checkContext, params));
      assert.deepEqual(checkContext._data, { messageKey: 'ownedByOther' });
      assert.deepEqual(checkContext._relatedNodes, [
        axe.utils.querySelectorAll(axe._tree, '#owner')[0]
      ]);
    });

    it('should pass when only some required children are owned', () => {
      const params = checkSetup(html`
        <div role="listbox" aria-owns="option"></div>
        <div role="listbox" id="target">
          <div role="option" id="option">Option 1</div>
          <div role="option">Option 2</div>
        </div>
      `);
      assert.isTrue(requiredChildrenCheck.apply(checkContext, params));
    });

    it('should pass when a descendant owns the required children', () => {
      const params = checkSetup(html`
        <div role="grid" id="target">
          <div role="rowgroup" aria-owns="row"></div>
          <div role="row" id="row"></div>
        </div>
      `);
      assert.isTrue(requiredChildrenCheck.apply(checkContext, params));
    });

    it('should pass when an owned group owns the required children', () => {
      const params = checkSetup(html`
        <div role="listbox" id="target" aria-owns="group">
          <div role="option" id="option">Option</div>
        </div>
        <div role="group" id="group" aria-owns="option"></div>
      `);
      assert.isTrue(requiredChildrenCheck.apply(checkContext, params));
    });

    it('should pass when all required children are owned but aria-busy', () => {
      const params = checkSetup(html`
        <div role="listbox" aria-owns="option"></div>
        <div role="listbox" id="target" aria-busy="true">
          <div role="option" id="option">Option</div>
        </div>
      `);
      assert.isTrue(requiredChildrenCheck.apply(checkContext, params));
    });

    it('should return undefined when all content is owned by another element', () => {
      const params = checkSetup(
        html`
          <div role="list" id="target"><button id="button">Button</button></div>
          <div role="group" aria-owns="button"></div>
        `,
        { reviewEmpty: ['list'] }
      );
      assert.isUndefined(requiredChildrenCheck.apply(checkContext, params));
    });
  });

  describe('options', () => {
    it('should not throw when options is incorrect', () => {
      const params = checkSetup('<div role="row" id="target"></div>');

      // Options: (incorrect)
      params[1] = ['menu'];
      assert.isFalse(requiredChildrenCheck.apply(checkContext, params));

      // Options: (incorrect)
      params[1] = null;
      assert.isFalse(requiredChildrenCheck.apply(checkContext, params));

      // Options: (incorrect)
      params[1] = 'menu';
      assert.isFalse(requiredChildrenCheck.apply(checkContext, params));
    });

    describe('reviewEmpty', () => {
      it('should return undefined instead of false when the role is in options.reviewEmpty', () => {
        const params = checkSetup('<div role="grid" id="target"></div>', {
          reviewEmpty: []
        });
        assert.isFalse(requiredChildrenCheck.apply(checkContext, params));

        // Options:
        params[1] = {
          reviewEmpty: ['grid']
        };
        assert.isUndefined(requiredChildrenCheck.apply(checkContext, params));
      });

      it('should return true if aria-busy preempts a reviewEmpty case', () => {
        const params = checkSetup(
          '<div role="grid" id="target" aria-busy="true"></div>',
          { reviewEmpty: ['grid'] }
        );
        assert.isTrue(requiredChildrenCheck.apply(checkContext, params));
      });

      it('should return undefined when the element has empty children', () => {
        const params = checkSetup(
          '<div role="listbox" id="target"><div></div></div>',
          { reviewEmpty: ['listbox'] }
        );
        assert.isUndefined(requiredChildrenCheck.apply(checkContext, params));
      });

      it('should return false when the element has empty child with role', () => {
        const params = checkSetup(
          '<div role="listbox" id="target"><div role="grid"></div></div>',
          { reviewEmpty: ['listbox'] }
        );
        assert.isFalse(requiredChildrenCheck.apply(checkContext, params));
      });

      it('should return undefined when there is a empty text node', () => {
        const params = checkSetup(
          '<div role="listbox" id="target"> &nbsp; <!-- empty --> \n\t </div>',
          { reviewEmpty: ['listbox'] }
        );
        assert.isUndefined(requiredChildrenCheck.apply(checkContext, params));
      });

      it('should return false when there is a non-empty text node', () => {
        const params = checkSetup(
          '<div role="listbox" id="target">  hello  </div>',
          { reviewEmpty: ['listbox'] }
        );
        assert.isFalse(requiredChildrenCheck.apply(checkContext, params));
      });

      it('should return undefined when the element has empty child with role=presentation', () => {
        const params = checkSetup(
          '<div role="listbox" id="target"><div role="presentation"></div></div>',
          { reviewEmpty: ['listbox'] }
        );
        assert.isUndefined(requiredChildrenCheck.apply(checkContext, params));
      });

      it('should return false when role=none child has visible content', () => {
        const params = checkSetup(
          '<div role="listbox" id="target"><div role="none">hello</div></div>',
          { reviewEmpty: ['listbox'] }
        );
        assert.isFalse(requiredChildrenCheck.apply(checkContext, params));
      });

      it('should return undefined when role=none child has hidden content', () => {
        const params = checkSetup(
          html`<div role="listbox" id="target">
            <div role="none">
              <h1 style="display:none">hello</h1>
              <h1 aria-hidden="true">hello</h1>
              <h1 style="visibility:hidden" aria-hidden="true">hello</h1>
            </div>
          </div>`,
          { reviewEmpty: ['listbox'] }
        );

        assert.isUndefined(requiredChildrenCheck.apply(checkContext, params));
      });

      it('should return undefined when the element has empty child with role=none', () => {
        const params = checkSetup(
          '<div role="listbox" id="target"><div role="none"></div></div>',
          { reviewEmpty: ['listbox'] }
        );
        assert.isUndefined(requiredChildrenCheck.apply(checkContext, params));
      });

      it('should return undefined when the element has hidden children', () => {
        const params = checkSetup(
          html`<div role="menu" id="target">
            <div role="menuitem" hidden></div>
            <div role="none" hidden></div>
            <div role="list" hidden></div>
          </div>`,
          { reviewEmpty: ['menu'] }
        );
        assert.isUndefined(requiredChildrenCheck.apply(checkContext, params));
      });

      it('should return undefined when the element has empty child and aria-label', () => {
        const params = checkSetup(
          '<div role="listbox" id="target" aria-label="listbox"><div></div></div>',
          { reviewEmpty: ['listbox'] }
        );
        assert.isUndefined(requiredChildrenCheck.apply(checkContext, params));
      });
    });
  });

  describe('ElementInternals', () => {
    it('should detect missing sole required child', () => {
      const params = checkSetup(
        '<div role="list" id="target"><testutils-element>Nothing here.</testutils-element></div>'
      );

      assert.isFalse(requiredChildrenCheck.apply(checkContext, params));
      // ensure element doesn't have [tabindex] on the selector
      assert.deepEqual(checkContext._data, {
        messageKey: 'unallowed',
        values: 'testutils-element'
      });
    });

    it('should pass when missing required children but aria-busy is set via elementInternals', () => {
      const params = checkSetup(
        html`<testutils-element
          id="target"
          no-role
          role="list"
          with-aria-busy="true"
          ><span>Item 1</span></testutils-element
        >`
      );
      assert.isTrue(requiredChildrenCheck.apply(checkContext, params));
      assert.deepEqual(checkContext._data, { messageKey: 'aria-busy' });
    });
  });
});
