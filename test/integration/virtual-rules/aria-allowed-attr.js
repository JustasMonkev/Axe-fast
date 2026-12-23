describe('aria-allowed-attr virtual-rule', () => {
  it('should pass for required attributes', () => {
    const results = axe.runVirtualRule('aria-allowed-attr', {
      nodeName: 'div',
      attributes: {
        role: 'checkbox',
        'aria-checked': true
      }
    });

    assert.lengthOf(results.passes, 1);
    assert.lengthOf(results.violations, 0);
    assert.lengthOf(results.incomplete, 0);
  });

  for (const nodeName of ['button', 'selectedcontent']) {
    it(`should fail for ${nodeName} in the button part of a select`, () => {
      const select = new axe.SerialVirtualNode({ nodeName: 'select' });
      const button = new axe.SerialVirtualNode({
        nodeName: 'button',
        attributes: { 'aria-label': 'Fruit' }
      });
      const content = new axe.SerialVirtualNode({
        nodeName: 'selectedcontent',
        attributes: { 'aria-label': 'Fruit' }
      });
      select.children = [button];
      button.parent = select;
      button.children = [content];
      content.parent = button;

      const results = axe.runVirtualRule(
        'aria-allowed-attr',
        nodeName === 'button' ? button : content
      );

      assert.lengthOf(results.passes, 0);
      assert.lengthOf(results.violations, 1);
      assert.lengthOf(results.incomplete, 0);
    });
  }

  it('should allow aria-required on file inputs', () => {
    const results = axe.runVirtualRule('aria-allowed-attr', {
      nodeName: 'input',
      attributes: { type: 'file', 'aria-required': true }
    });

    assert.lengthOf(results.passes, 1);
  });

  it('should fail for aria-required on color inputs', () => {
    const results = axe.runVirtualRule('aria-allowed-attr', {
      nodeName: 'input',
      attributes: { type: 'color', 'aria-required': true }
    });

    assert.lengthOf(results.violations, 1);
  });

  it('should pass for allowed attributes', () => {
    const results = axe.runVirtualRule('aria-allowed-attr', {
      nodeName: 'div',
      attributes: {
        role: 'radio',
        'aria-required': true,
        'aria-checked': true
      }
    });

    assert.lengthOf(results.passes, 1);
    assert.lengthOf(results.violations, 0);
    assert.lengthOf(results.incomplete, 0);
  });

  it('should fail for non-default case-sensitive values', () => {
    const results = axe.runVirtualRule('aria-allowed-attr', {
      nodeName: 'div',
      attributes: {
        role: 'checkbox',
        'aria-checked': 'TRUE'
      }
    });

    assert.lengthOf(results.passes, 0);
    assert.lengthOf(results.violations, 1);
    assert.lengthOf(results.incomplete, 0);
  });

  it('should be incomplete for default case-sensitive values', () => {
    const results = axe.runVirtualRule('aria-allowed-attr', {
      nodeName: 'div',
      attributes: {
        role: 'checkbox',
        'aria-busy': 'FALSE'
      }
    });

    assert.lengthOf(results.passes, 0);
    assert.lengthOf(results.violations, 0);
    assert.lengthOf(results.incomplete, 1);
  });

  it('should report only non-default values when both kinds are present', () => {
    const results = axe.runVirtualRule('aria-allowed-attr', {
      nodeName: 'div',
      attributes: {
        role: 'checkbox',
        'aria-checked': 'TRUE',
        'aria-busy': 'FALSE'
      }
    });

    assert.lengthOf(results.passes, 0);
    assert.lengthOf(results.violations, 1);
    assert.lengthOf(results.incomplete, 0);
    assert.deepEqual(results.violations[0].nodes[0].all[0].data, {
      messageKey: 'caseSensitive',
      values: ['aria-checked="TRUE"']
    });
  });

  it('should pass for invalid attributes', () => {
    const results = axe.runVirtualRule('aria-allowed-attr', {
      nodeName: 'div',
      attributes: {
        role: 'dialog',
        'aria-cats': true
      }
    });

    assert.lengthOf(results.passes, 1);
    assert.lengthOf(results.violations, 0);
    assert.lengthOf(results.incomplete, 0);
  });

  it('should pass for global attributes and element with no role', () => {
    const results = axe.runVirtualRule('aria-allowed-attr', {
      nodeName: 'div',
      attributes: {
        'aria-busy': true
      }
    });

    assert.lengthOf(results.passes, 1);
    assert.lengthOf(results.violations, 0);
    assert.lengthOf(results.incomplete, 0);
  });

  it('should fail for non-global attributes and element with no role', () => {
    const results = axe.runVirtualRule('aria-allowed-attr', {
      nodeName: 'div',
      attributes: {
        'aria-checked': true
      }
    });

    assert.lengthOf(results.passes, 0);
    assert.lengthOf(results.violations, 1);
    assert.lengthOf(results.incomplete, 0);
  });

  it('should fail for unallowed attributes', () => {
    const results = axe.runVirtualRule('aria-allowed-attr', {
      nodeName: 'div',
      attributes: {
        role: 'link',
        'aria-selected': true
      }
    });

    assert.lengthOf(results.passes, 0);
    assert.lengthOf(results.violations, 1);
    assert.lengthOf(results.incomplete, 0);
  });

  it('should fail for unallowed attributes - implicit role', () => {
    const results = axe.runVirtualRule('aria-allowed-attr', {
      nodeName: 'a',
      attributes: {
        href: '#',
        'aria-selected': true
      }
    });

    assert.lengthOf(results.passes, 0);
    assert.lengthOf(results.violations, 1);
    assert.lengthOf(results.incomplete, 0);
  });

  it('should fail for unsupported attributes', () => {
    axe.configure({
      standards: {
        ariaAttrs: {
          'aria-mccheddarton': {
            unsupported: true
          }
        }
      }
    });

    const results = axe.runVirtualRule('aria-allowed-attr', {
      nodeName: 'div',
      attributes: {
        role: 'checkbox',
        'aria-mccheddarton': true
      }
    });

    assert.lengthOf(results.passes, 0);
    assert.lengthOf(results.violations, 1);
    assert.lengthOf(results.incomplete, 0);
  });

  it('should incomplete for non-global attributes and custom element', () => {
    const results = axe.runVirtualRule('aria-allowed-attr', {
      nodeName: 'custom-elm1',
      attributes: {
        'aria-checked': true
      }
    });

    assert.lengthOf(results.passes, 0);
    assert.lengthOf(results.violations, 0);
    assert.lengthOf(results.incomplete, 1);
  });

  it('should incomplete for a deprecated attribute', () => {
    const results = axe.runVirtualRule('aria-allowed-attr', {
      nodeName: 'div',
      attributes: {
        role: 'button',
        'aria-grabbed': true
      }
    });

    assert.lengthOf(results.passes, 0);
    assert.lengthOf(results.violations, 0);
    assert.lengthOf(results.incomplete, 1);
  });

  it('should fail a deprecated attribute combined with an unallowed attribute', () => {
    const results = axe.runVirtualRule('aria-allowed-attr', {
      nodeName: 'div',
      attributes: {
        role: 'button',
        'aria-grabbed': true,
        'aria-level': 2
      }
    });

    assert.lengthOf(results.passes, 0);
    assert.lengthOf(results.violations, 1);
    assert.lengthOf(results.incomplete, 0);
  });

  it('should use the current role of a node that is run again', () => {
    const vNode = new axe.SerialVirtualNode({
      nodeName: 'div',
      attributes: { role: 'button', 'aria-checked': 'true' }
    });
    const violations = ['button', 'checkbox', 'link'].map(role => {
      vNode._attrs.role = role;
      return axe.runVirtualRule('aria-allowed-attr', vNode).violations.length;
    });
    assert.deepEqual(violations, [1, 0, 1]);
  });
});
