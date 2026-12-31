describe('no-naming-method-matches', () => {
  const html = axe.testUtils.html;

  const fixture = document.getElementById('fixture');
  const queryFixture = axe.testUtils.queryFixture;
  const rule = axe.utils.getRule('aria-toggle-field-name');

  afterEach(() => {
    fixture.innerHTML = '';
  });

  it('returns false for node `a[href]`', () => {
    const vNode = queryFixture('<a href="# role="checkbox" id="target"></a>');
    const actual = rule.matches(null, vNode);
    assert.isFalse(actual);
  });

  it('returns false for node `map area[href]`', () => {
    const vNode = queryFixture(
      '<map><area id="target" href="#" role="checkbox"></map>'
    );
    const actual = rule.matches(null, vNode);
    assert.isFalse(actual);
  });

  it('returns false when node is either INPUT, SELECT or TEXTAREA', () => {
    ['input', 'select', 'textarea'].forEach(node => {
      const vNode = queryFixture(
        `<${node} role="menuitemcheckbox" id="target"><${node}>`
      );
      const actual = rule.matches(null, vNode);
      assert.isFalse(actual);
    });
  });

  it('returns false when node is IMG', () => {
    const vNode = queryFixture('<img id="target" role="menuitemradio">');
    const actual = rule.matches(null, vNode);
    assert.isFalse(actual);
  });

  it('returns false when node is not SVG', () => {
    const vNode = queryFixture('<svg id="target"></svg>');
    const actual = rule.matches(null, vNode);
    assert.isFalse(actual);
  });

  it('returns false when node is BUTTON', () => {
    const vNode = queryFixture('<button id="target"></button>');
    const actual = rule.matches(null, vNode);
    assert.isFalse(actual);
  });

  it('returns false when node is SUMMARY', () => {
    const vNode = queryFixture('<summary id="target"></summary>');
    const actual = rule.matches(null, vNode);
    assert.isFalse(actual);
  });

  ['button', 'checkbox', 'textbox'].forEach(role => {
    it(`returns true for a summary with role="${role}"`, () => {
      const vNode = queryFixture(html`
        <details>
          <summary id="target" role="${role}"></summary>
        </details>
      `);
      assert.isTrue(rule.matches(null, vNode));
    });
  });

  ['none', 'presentation', 'invalid', 'command', ''].forEach(role => {
    it(`returns false for a summary with role="${role}"`, () => {
      const vNode = queryFixture(html`
        <details>
          <summary id="target" role="${role}"></summary>
        </details>
      `);
      assert.isFalse(rule.matches(null, vNode));
    });
  });

  it('returns false for a summary combobox with a child input', () => {
    const vNode = queryFixture(html`
      <details>
        <summary id="target" role="combobox"><input type="text" /></summary>
      </details>
    `);
    assert.isFalse(rule.matches(null, vNode));
  });

  it('returns false for a summary listbox popup of a combobox', () => {
    const vNode = queryFixture(html`
      <div role="combobox" aria-controls="target"></div>
      <details>
        <summary id="target" role="listbox"></summary>
      </details>
    `);
    assert.isFalse(rule.matches(null, vNode));
  });

  it('returns false for INPUT of type `BUTTON`, `SUBMIT` or `RESET`', () => {
    ['button', 'submit', 'reset'].forEach(type => {
      const vNode = queryFixture(
        html`<input id="target" role="radio" type="${type}" />`
      );
      const actual = rule.matches(null, vNode);
      assert.isFalse(actual);
    });
  });

  it('returns false when role=`combobox` has a child input', () => {
    const vNode = queryFixture(
      '<div id="target" role="combobox"><input type="text"/></div>'
    );
    const actual = rule.matches(null, vNode);
    assert.isFalse(actual);
  });

  it('returns true when role=`combobox` only has a hidden input of any letter case', () => {
    for (const type of ['hidden', 'HIDDEN']) {
      const vNode = queryFixture(
        `<div id="target" role="combobox"><input type="${type}"/></div>`
      );
      assert.isTrue(rule.matches(null, vNode), type);
    }
  });

  it('returns false for the listbox popup of a role=`combobox`', () => {
    const vNode = queryFixture(html`
      <div role="combobox" aria-controls="target"></div>
      <div id="target" role="listbox"></div>
    `);
    const actual = rule.matches(null, vNode);
    assert.isFalse(actual);
  });

  it('returns true for the dialog popup of a role=`combobox`', () => {
    const vNode = queryFixture(html`
      <div role="combobox" aria-controls="target"></div>
      <div id="target" role="dialog"></div>
    `);
    const actual = rule.matches(null, vNode);
    assert.isTrue(actual);
  });

  describe('form-associated custom elements', () => {
    it('reports unnamed textboxes wrapped by labels for other controls without captured internals', async () => {
      fixture.innerHTML = html`
        <label for="other">
          Other
          <testutils-form-element
            id="first"
            role="textbox"
          ></testutils-form-element>
        </label>
        <input id="other" />
        <label>
          Another<input />
          <testutils-form-element
            id="second"
            role="textbox"
          ></testutils-form-element>
        </label>
      `;
      for (const field of fixture.querySelectorAll('testutils-form-element')) {
        delete field._internals;
      }

      const { violations, incomplete } = await axe.run(fixture, {
        runOnly: ['aria-input-field-name']
      });
      assert.lengthOf(incomplete, 0);
      assert.deepEqual(
        violations.map(({ nodes }) => nodes.map(({ target }) => target)),
        [[['#first'], ['#second']]]
      );
    });

    it('returns false when named by an explicit label', () => {
      const vNode = queryFixture(html`
        <label for="target">Label</label>
        <testutils-form-element
          id="target"
          role="checkbox"
        ></testutils-form-element>
      `);
      assert.isFalse(rule.matches(null, vNode));
    });

    it('returns false when named by an implicit label', () => {
      const vNode = queryFixture(html`
        <label>
          Label
          <testutils-form-element
            id="target"
            role="checkbox"
          ></testutils-form-element>
        </label>
      `);
      vNode.elementInternals = undefined;
      assert.isFalse(rule.matches(null, vNode));
    });

    it('returns true when the name differs from the label', () => {
      const vNode = queryFixture(html`
        <label for="target">Label</label>
        <testutils-form-element
          id="target"
          role="checkbox"
          aria-label="Name"
        ></testutils-form-element>
      `);
      assert.isTrue(rule.matches(null, vNode));
    });

    it('returns true when the label is empty or missing', () => {
      let vNode = queryFixture(html`
        <label for="target"></label>
        <testutils-form-element
          id="target"
          role="checkbox"
        ></testutils-form-element>
      `);
      assert.isTrue(rule.matches(null, vNode));

      vNode = queryFixture(
        '<testutils-form-element id="target" role="checkbox"></testutils-form-element>'
      );
      assert.isTrue(rule.matches(null, vNode));
    });

    it('returns true for elements a label does not name', () => {
      let vNode = queryFixture(html`
        <label for="target">Label</label>
        <testutils-element id="target" role="checkbox"></testutils-element>
      `);
      assert.isTrue(rule.matches(null, vNode));

      vNode = queryFixture(html`
        <label for="target">Label</label>
        <div id="target" role="checkbox"></div>
      `);
      assert.isTrue(rule.matches(null, vNode));
    });
  });

  it('returns true for a div with role=`button`', () => {
    const vNode = queryFixture('<div id="target" role="button"></div>');
    const actual = rule.matches(null, vNode);
    assert.isTrue(actual);
  });
});
