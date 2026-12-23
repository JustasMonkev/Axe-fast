describe('frame-title-unique virtual-rule', () => {
  ['title', 'aria-label'].forEach(attr => {
    it(`should pass for ${attr}`, () => {
      const results = axe.runVirtualRule('frame-title-unique', {
        nodeName: 'iframe',
        attributes: {
          [attr]: 'foobar'
        }
      });

      assert.lengthOf(results.passes, 1);
      assert.lengthOf(results.violations, 0);
      assert.lengthOf(results.incomplete, 0);
    });
  });

  it('should use the title when aria-labelledby cannot be resolved', () => {
    const results = axe.runVirtualRule('frame-title-unique', {
      nodeName: 'iframe',
      attributes: {
        'aria-labelledby': 'foobar',
        title: 'foobar'
      }
    });

    assert.lengthOf(results.passes, 1);
    assert.lengthOf(results.violations, 0);
    assert.lengthOf(results.incomplete, 0);
  });

  it('should be inapplicable when only aria-labelledby is set', () => {
    const results = axe.runVirtualRule('frame-title-unique', {
      nodeName: 'iframe',
      attributes: {
        'aria-labelledby': 'foobar'
      }
    });

    assert.lengthOf(results.inapplicable, 1);
  });
});
