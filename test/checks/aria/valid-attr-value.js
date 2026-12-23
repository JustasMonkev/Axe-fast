describe('aria-valid-attr-value', () => {
  const html = axe.testUtils.html;

  const fixture = document.getElementById('fixture');
  const queryFixture = axe.testUtils.queryFixture;
  const checkContext = axe.testUtils.MockCheckContext();
  const fixtureSetup = axe.testUtils.fixtureSetup;
  const shadowCheckSetup = axe.testUtils.shadowCheckSetup;
  const validAttrValueCheck = axe.testUtils.getCheckEvaluate(
    'aria-valid-attr-value'
  );

  afterEach(() => {
    fixture.innerHTML = '';
    checkContext.reset();
  });

  it('should not check the validity of attribute names', () => {
    const vNode = queryFixture(
      '<div id="target" aria-cats="true" aria-selected="true"></div>'
    );

    assert.isTrue(validAttrValueCheck.call(checkContext, null, null, vNode));
    assert.isNull(checkContext._data);
  });

  it('should return true if all values are valid', () => {
    const vNode = queryFixture(
      '<div id="target" aria-selected="true" aria-checked="true" aria-relevant="additions removals"></div>'
    );

    assert.isTrue(validAttrValueCheck.call(checkContext, null, null, vNode));
    assert.isNull(checkContext._data);
  });

  it('should return true if idref(s) values are valid', () => {
    const vNode = queryFixture(html`
      <div
        id="target"
        aria-owns="test_tgt1 test_tgt2"
        aria-activedescendant="test_tgt1"
      ></div>
      <div id="test_tgt1"></div>
      <div id="test_tgt2"></div>
    `);

    assert.isTrue(validAttrValueCheck.call(checkContext, null, null, vNode));
    assert.isNull(checkContext._data);
  });

  it('should return false if any values are invalid', () => {
    const vNode = queryFixture(
      '<div id="target" aria-live="polite" aria-selected="0"></div>'
    );

    assert.isFalse(validAttrValueCheck.call(checkContext, null, null, vNode));
    assert.deepEqual(checkContext._data, ['aria-selected="0"']);
  });

  it('should allow empty strings rather than idref', () => {
    const tree = fixtureSetup(html`
      <button aria-controls="">Button</button>
      <div aria-activedescendant=""></div>
    `);
    const passing1 = tree.children.find(n => n.props.nodeName === 'button');
    const passing2 = tree.children.find(n => n.props.nodeName === 'div');
    assert.isTrue(validAttrValueCheck.call(checkContext, null, null, passing1));
    assert.isTrue(validAttrValueCheck.call(checkContext, null, null, passing2));
  });

  it('should allow empty strings rather than idrefs', () => {
    const tree = fixtureSetup(html`
      <button aria-labelledby="">Button</button>
      <div aria-owns=""></div>
    `);
    const passing1 = tree.children.find(n => n.props.nodeName === 'button');
    const passing2 = tree.children.find(n => n.props.nodeName === 'div');
    assert.isTrue(validAttrValueCheck.call(checkContext, null, null, passing1));
    assert.isTrue(validAttrValueCheck.call(checkContext, null, null, passing2));
  });

  it('should pass on aria-controls and aria-expanded=false when the element is not in the DOM', () => {
    const vNode = queryFixture(
      '<button id="target" aria-controls="test" aria-expanded="false">Button</button>'
    );
    assert.isTrue(validAttrValueCheck.call(checkContext, null, null, vNode));
  });

  it('should pass on aria-controls and aria-selected=false when the element is not in the DOM', () => {
    const vNode = queryFixture(
      '<button id="target" aria-controls="test" aria-selected="false">Button</button>'
    );
    assert.isTrue(validAttrValueCheck.call(checkContext, null, null, vNode));
  });

  it('should return undefined on aria-controls and aria-expanded=true when the element is not in the DOM', () => {
    const vNode = queryFixture(
      '<button id="target" aria-controls="test" aria-expanded="true">Button</button>'
    );
    assert.isUndefined(
      validAttrValueCheck.call(checkContext, null, null, vNode)
    );
    assert.deepEqual(checkContext._data, {
      messageKey: 'noId',
      needsReview: 'aria-controls="test"'
    });
  });

  it('should return undefined on aria-controls on a tab with aria-selected=true when the element is not in the DOM', () => {
    const vNode = queryFixture(
      '<button id="target" role="tab" aria-controls="test" aria-selected="true">Button</button>'
    );
    assert.isUndefined(
      validAttrValueCheck.call(checkContext, null, null, vNode)
    );
    assert.deepEqual(checkContext._data, {
      messageKey: 'noId',
      needsReview: 'aria-controls="test"'
    });
  });

  it('should pass on aria-controls on a tab without aria-selected when the element is not in the DOM', () => {
    const vNode = queryFixture(
      '<button id="target" role="tab" aria-controls="test">Button</button>'
    );
    assert.isTrue(validAttrValueCheck.call(checkContext, null, null, vNode));
  });

  it('should pass on aria-controls on a tab with aria-selected=true and aria-expanded=false when the element is not in the DOM', () => {
    const vNode = queryFixture(
      '<button id="target" role="tab" aria-controls="test" aria-selected="true" aria-expanded="false">Button</button>'
    );
    assert.isTrue(validAttrValueCheck.call(checkContext, null, null, vNode));
  });

  it('should pass on aria-controls when the element is not in the DOM', () => {
    const vNode = queryFixture(
      '<button id="target" aria-controls="test">Button</button>'
    );
    assert.isTrue(validAttrValueCheck.call(checkContext, null, null, vNode));
  });

  it('should fail on aria-controls on a combobox with aria-expanded=true when the element is not in the DOM', () => {
    const vNode = queryFixture(
      '<div id="target" role="combobox" aria-controls="test" aria-expanded="true">Button</div>'
    );
    assert.isFalse(validAttrValueCheck.call(checkContext, null, null, vNode));
  });

  it('should pass on aria-controls on a combobox with aria-expanded=false when the element is not in the DOM', () => {
    const vNode = queryFixture(
      '<div id="target" role="combobox" aria-controls="test" aria-expanded="false">Button</div>'
    );
    assert.isTrue(validAttrValueCheck.call(checkContext, null, null, vNode));
  });

  it('should pass on aria-controls on a combobox without aria-expanded when the element is not in the DOM', () => {
    const vNode = queryFixture(
      '<div id="target" role="combobox" aria-controls="test">Button</div>'
    );
    assert.isTrue(validAttrValueCheck.call(checkContext, null, null, vNode));
  });

  it('should fail on aria-owns on a combobox with aria-expanded=true when the element is not in the DOM', () => {
    const vNode = queryFixture(
      '<div id="target" role="combobox" aria-owns="test" aria-expanded="true">Button</div>'
    );
    assert.isFalse(validAttrValueCheck.call(checkContext, null, null, vNode));
  });

  it('should return undefined on aria-owns on a native combobox when the element is not in the DOM', () => {
    for (const markup of [
      '<select id="target" aria-owns="test"></select>',
      '<input id="target" list="list" aria-owns="test" /><datalist id="list"></datalist>'
    ]) {
      const vNode = queryFixture(markup);
      assert.isUndefined(
        validAttrValueCheck.call(checkContext, null, null, vNode)
      );
      assert.deepEqual(checkContext._data, {
        messageKey: 'noId',
        needsReview: 'aria-owns="test"'
      });
    }
  });

  it('should fail on aria-owns on a native combobox with aria-expanded=true when the element is not in the DOM', () => {
    const vNode = queryFixture(
      '<select id="target" aria-owns="test" aria-expanded="true"></select>'
    );
    assert.isFalse(validAttrValueCheck.call(checkContext, null, null, vNode));
  });

  it('should pass on aria-owns on a combobox with aria-expanded=false when the element is not in the DOM', () => {
    const vNode = queryFixture(
      '<div id="target" role="combobox" aria-owns="test" aria-expanded="false">Button</div>'
    );
    assert.isTrue(validAttrValueCheck.call(checkContext, null, null, vNode));
  });

  it('should pass on aria-owns on a combobox without aria-expanded when the element is not in the DOM', () => {
    const vNode = queryFixture(
      '<div id="target" role="combobox" aria-owns="test">Button</div>'
    );
    assert.isTrue(validAttrValueCheck.call(checkContext, null, null, vNode));
  });

  it('should return undefined on aria-controls with aria-haspopup as we cannot determine if it is in the DOM later', () => {
    const vNode = queryFixture(
      '<button id="target" aria-controls="test" aria-haspopup="true">Button</button>'
    );
    assert.isUndefined(
      validAttrValueCheck.call(checkContext, null, null, vNode)
    );
    assert.deepEqual(checkContext._data, {
      messageKey: 'controlsWithinPopup',
      needsReview: 'aria-controls="test"'
    });
  });

  it('should pass on aria-controls with aria-haspopup when the element is in the DOM', () => {
    const vNode = queryFixture(html`
      <button id="target" aria-controls="test" aria-haspopup="true">
        Button
      </button>
      <div id="test">Popup</div>
    `);
    assert.isTrue(validAttrValueCheck.call(checkContext, null, null, vNode));
    assert.isNull(checkContext._data);
  });

  it('should pass on aria-owns and aria-expanded=false when the element is not in the DOM', () => {
    const vNode = queryFixture(
      '<button id="target" aria-owns="test" aria-expanded="false">Button</button>'
    );
    assert.isTrue(validAttrValueCheck.call(checkContext, null, null, vNode));
  });

  it('should return undefined on aria-owns and aria-expanded=true when the element is not in the DOM', () => {
    const vNode = queryFixture(
      '<button id="target" aria-owns="test" aria-expanded="true">Button</button>'
    );
    assert.isUndefined(
      validAttrValueCheck.call(checkContext, null, null, vNode)
    );
    assert.deepEqual(checkContext._data, {
      messageKey: 'noId',
      needsReview: 'aria-owns="test"'
    });
  });

  it('should return undefined on aria-owns when the element is not in the DOM', () => {
    const vNode = queryFixture(
      '<button id="target" aria-owns="test">Button</button>'
    );
    assert.isUndefined(
      validAttrValueCheck.call(checkContext, null, null, vNode)
    );
    assert.deepEqual(checkContext._data, {
      messageKey: 'noId',
      needsReview: 'aria-owns="test"'
    });
  });

  it('should fail on aria-level when the value is less than 1', () => {
    const vNode = queryFixture(
      '<div id="target" role="heading" aria-level="0">Heading</div>'
    );
    assert.isFalse(validAttrValueCheck.call(checkContext, null, null, vNode));
  });

  it('should return undefined on aria-describedby when the element is not in the DOM', () => {
    const vNode = queryFixture(
      '<button id="target" aria-describedby="test">Button</button>'
    );
    assert.isUndefined(
      validAttrValueCheck.call(checkContext, null, null, vNode)
    );
    assert.deepEqual(checkContext._data, {
      messageKey: 'noId',
      needsReview: 'aria-describedby="test"'
    });
  });

  it('should return undefined on aria-describedby when the element is in a different shadow tree', () => {
    const params = shadowCheckSetup(
      '<div></div>',
      '<button id="target" aria-describedby="test">Button</button>'
    );
    assert.isUndefined(validAttrValueCheck.apply(checkContext, params));
    assert.deepEqual(checkContext._data, {
      messageKey: 'noIdShadow',
      needsReview: 'aria-describedby="test"'
    });
  });

  it('should return undefined on aria-controls of a selected tab when the element is in a different shadow tree', () => {
    const params = shadowCheckSetup(
      '<div></div>',
      '<button id="target" role="tab" aria-selected="true" aria-controls="test">Button</button>'
    );
    assert.isUndefined(validAttrValueCheck.apply(checkContext, params));
    assert.deepEqual(checkContext._data, {
      messageKey: 'noIdShadow',
      needsReview: 'aria-controls="test"'
    });
  });

  it('should return undefined on aria-labelledby when the element is not in the DOM', () => {
    const vNode = queryFixture(
      '<button id="target" aria-labelledby="test">Button</button>'
    );
    assert.isUndefined(
      validAttrValueCheck.call(checkContext, null, null, vNode)
    );
    assert.deepEqual(checkContext._data, {
      messageKey: 'noId',
      needsReview: 'aria-labelledby="test"'
    });
  });

  it('should return undefined on aria-labelledby when the element is in a different shadow tree', () => {
    const params = shadowCheckSetup(
      '<div></div>',
      '<button id="target" aria-labelledby="test">Button</button>'
    );
    assert.isUndefined(validAttrValueCheck.apply(checkContext, params));
    assert.deepEqual(checkContext._data, {
      messageKey: 'noIdShadow',
      needsReview: 'aria-labelledby="test"'
    });
  });

  it('should return undefined on aria-current with invalid value', () => {
    const vNode = queryFixture(
      '<button id="target" aria-current="test">Button</button>'
    );
    assert.isUndefined(
      validAttrValueCheck.call(checkContext, null, null, vNode)
    );
  });

  it('should return undefined on aria-checked=mixed with role=switch', () => {
    for (const value of ['mixed', 'MIXED']) {
      const vNode = queryFixture(
        `<button id="target" role="switch" aria-checked="${value}">Button</button>`
      );
      assert.isUndefined(
        validAttrValueCheck.call(checkContext, null, null, vNode)
      );
      assert.deepEqual(checkContext._data, {
        messageKey: 'switchMixed',
        needsReview: 'aria-checked="mixed"'
      });
    }
  });

  it('should not throw when aria-checked is removed during the run', () => {
    const vNode = queryFixture(
      '<button id="target" role="switch" aria-checked="true">Button</button>'
    );
    assert.include(vNode.attrNames, 'aria-checked');
    vNode.actualNode.removeAttribute('aria-checked');
    assert.isFalse(validAttrValueCheck.call(checkContext, null, null, vNode));
  });

  it('should return true on aria-checked=mixed with role=checkbox', () => {
    const vNode = queryFixture(
      '<button id="target" role="checkbox" aria-checked="mixed">Button</button>'
    );
    assert.isTrue(validAttrValueCheck.call(checkContext, null, null, vNode));
  });

  it('should return true on role=switch with a supported aria-checked value', () => {
    for (const value of ['true', 'false']) {
      const vNode = queryFixture(
        `<button id="target" role="switch" aria-checked="${value}">Button</button>`
      );
      assert.isTrue(validAttrValueCheck.call(checkContext, null, null, vNode));
    }
  });

  it('should return true on valid aria-labelledby value within img elm', () => {
    const vNode = queryFixture(html`
      <div id="foo">hello world</div>
      <img id="target" role="button" aria-labelledby="foo" />
    `);
    assert.isTrue(validAttrValueCheck.call(checkContext, null, null, vNode));
  });

  it('should return undefined on invalid aria-labelledby value within img elm', () => {
    const vNode = queryFixture(html`
      <div id="foo">hello world</div>
      <img id="target" role="button" aria-labelledby="hazaar" />
    `);
    assert.isUndefined(
      validAttrValueCheck.call(checkContext, null, null, vNode)
    );
  });

  describe('null values', () => {
    afterEach(() => {
      axe.reset();
    });

    it('returns undefined when a boolean attribute is null', () => {
      const vNode = queryFixture(
        '<div id="target" role="checkbox" aria-checked></div>'
      );
      assert.isUndefined(
        validAttrValueCheck.call(checkContext, null, null, vNode)
      );
      assert.deepEqual(checkContext._data, {
        messageKey: 'empty',
        needsReview: 'aria-checked'
      });
    });

    it('returns undefined when a boolean attribute is empty', () => {
      const vNode = queryFixture(
        '<div id="target" role="checkbox" aria-checked=""></div>'
      );
      assert.isUndefined(
        validAttrValueCheck.call(checkContext, null, null, vNode)
      );
      assert.deepEqual(checkContext._data, {
        messageKey: 'empty',
        needsReview: 'aria-checked'
      });
    });

    it('returns false for empty string values that are not allowed to be empty', () => {
      axe.configure({
        standards: {
          ariaAttrs: {
            'aria-valuetext': {
              allowEmpty: false
            }
          }
        }
      });
      const vNode = queryFixture(
        '<div id="target" aria-valuetext="" role="range"></div>'
      );
      assert.isFalse(validAttrValueCheck.call(checkContext, null, null, vNode));
    });

    it('returns false if there are other issues', () => {
      const vNode = queryFixture(
        '<div id="target" role="checkbox" aria-checked aria-invalid="none"></div>'
      );
      assert.isFalse(validAttrValueCheck.call(checkContext, null, null, vNode));
      assert.deepEqual(checkContext._data, ['aria-invalid="none"']);
    });
  });

  describe('options', () => {
    it('should exclude supplied attributes', () => {
      const vNode = queryFixture(
        '<div id="target" aria-live="nope" aria-describedby="no exist k thx"></div>'
      );
      assert.isTrue(
        validAttrValueCheck.call(
          checkContext,
          null,
          ['aria-live', 'aria-describedby'],
          vNode
        )
      );
    });
  });

  describe('elementInternals', () => {
    it('skips aria-controls check when aria-expanded=false is set via elementInternals', () => {
      const vNode = axe.testUtils.queryFixture(html`
        <testutils-element
          id="target"
          no-role
          aria-controls="nonexistent"
          with-aria-expanded="false"
        ></testutils-element>
      `);
      assert.isTrue(validAttrValueCheck.call(checkContext, null, null, vNode));
    });
  });

  describe('SerialVirtualNode', () => {
    it('should return undefined for idref attribute', () => {
      const vNode = new axe.SerialVirtualNode({
        nodeName: 'button',
        attributes: {
          'aria-owns': 'test'
        }
      });

      assert.isUndefined(
        validAttrValueCheck.call(checkContext, null, null, vNode)
      );
      assert.deepEqual(checkContext._data, {
        messageKey: 'idrefs',
        needsReview: 'aria-owns="test"'
      });
    });

    it('should return true for empty idref attribute', () => {
      const vNode = new axe.SerialVirtualNode({
        nodeName: 'button',
        attributes: {
          'aria-owns': ''
        }
      });
      assert.isTrue(validAttrValueCheck.call(checkContext, null, null, vNode));
    });
  });
});
