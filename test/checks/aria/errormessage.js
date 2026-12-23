describe('aria-errormessage', () => {
  const { html, queryFixture, checkSetup, MockCheckContext } = axe.testUtils;
  const checkContext = MockCheckContext();

  afterEach(() => {
    checkContext.reset();
  });

  it('should return false if aria-errormessage value is invalid', () => {
    const vNode = queryFixture(html`
      <div id="target" aria-errormessage="plain" aria-invalid="true">
        <div id="plain"></div>
      </div>
    `);
    assert.isFalse(
      axe.testUtils
        .getCheckEvaluate('aria-errormessage')
        .call(checkContext, null, null, vNode)
    );
  });

  it('should return undefined if aria-errormessage references an element that does not exist', () => {
    const vNode = queryFixture(html`
      <div id="target" aria-errormessage="plain" aria-invalid="true">
        <div></div>
      </div>
    `);
    assert.isUndefined(
      axe.testUtils
        .getCheckEvaluate('aria-errormessage')
        .call(checkContext, null, null, vNode)
    );
  });

  it('should return true if aria-errormessage id is alert', () => {
    const vNode = queryFixture(html`
      <div id="target" aria-errormessage="alert" aria-invalid="true">
        <div id="alert" role="alert"></div>
      </div>
    `);
    assert.isTrue(
      axe.testUtils
        .getCheckEvaluate('aria-errormessage')
        .call(checkContext, null, null, vNode)
    );
  });

  it('should return true if aria-errormessage id is aria-live=assertive', () => {
    const vNode = queryFixture(html`
      <div id="target" aria-errormessage="live" aria-invalid="true">
        <div id="live" aria-live="assertive"></div>
      </div>
    `);
    assert.isTrue(
      axe.testUtils
        .getCheckEvaluate('aria-errormessage')
        .call(checkContext, null, null, vNode)
    );
  });

  it('should return true if aria-errormessage id is aria-describedby', () => {
    const vNode = queryFixture(html`
      <div
        id="target"
        aria-errormessage="plain"
        aria-describedby="plain"
        aria-invalid="true"
      >
        <div id="plain"></div>
      </div>
    `);
    assert.isTrue(
      axe.testUtils
        .getCheckEvaluate('aria-errormessage')
        .call(checkContext, null, null, vNode)
    );
  });

  it('should return false if aria-errormessage has multiple ids (unsupported)', () => {
    const vNode = queryFixture(html`
      <input
        id="target"
        aria-invalid="true"
        aria-describedby="error1 error2"
        aria-errormessage="error1 error2"
      />
      <div id="error1">Error 1</div>
      <div id="error2">Error 2</div>
    `);
    assert.isFalse(
      axe.testUtils
        .getCheckEvaluate('aria-errormessage')
        .call(checkContext, null, null, vNode)
    );
    assert.deepEqual(checkContext._data, {
      messageKey: 'unsupported',
      values: ['error1', 'error2']
    });
  });

  it('should return false if aria-errormessage has multiple ids even when one is in aria-describedby', () => {
    const vNode = queryFixture(html`
      <input
        id="target"
        aria-invalid="true"
        aria-describedby="error1"
        aria-errormessage="error1 error2"
      />
      <div id="error1">Error 1</div>
      <div id="error2">Error 2</div>
    `);
    assert.isFalse(
      axe.testUtils
        .getCheckEvaluate('aria-errormessage')
        .call(checkContext, null, null, vNode)
    );
    assert.deepEqual(checkContext._data, {
      messageKey: 'unsupported',
      values: ['error1', 'error2']
    });
  });

  it('should return false if aria-errormessage has multiple ids even when none are in aria-describedby', () => {
    const vNode = queryFixture(html`
      <input
        id="target"
        aria-invalid="true"
        aria-describedby="other"
        aria-errormessage="error1 error2"
      />
      <div id="other">Other</div>
      <div id="error1">Error 1</div>
      <div id="error2">Error 2</div>
    `);
    assert.isFalse(
      axe.testUtils
        .getCheckEvaluate('aria-errormessage')
        .call(checkContext, null, null, vNode)
    );
    assert.deepEqual(checkContext._data, {
      messageKey: 'unsupported',
      values: ['error1', 'error2']
    });
  });

  it('sets an unsupported message when aria-errormessage contains multiple ids', () => {
    const vNode = queryFixture(html`
      <div id="target" aria-errormessage=" foo  bar 	baz  " aria-invalid="true">
        <div id="plain"></div>
      </div>
    `);
    assert.isFalse(
      axe.testUtils
        .getCheckEvaluate('aria-errormessage')
        .call(checkContext, null, null, vNode)
    );
    assert.deepEqual(checkContext._data, {
      messageKey: 'unsupported',
      values: ['foo', 'bar', 'baz']
    });
  });

  it('returns true when aria-errormessage is empty, if that is allowed', () => {
    axe.configure({
      standards: {
        ariaAttrs: {
          'aria-errormessage': {
            allowEmpty: true
          }
        }
      }
    });
    const vNode = queryFixture(
      '<div id="target" aria-errormessage=" " aria-invalid="true"></div>'
    );
    assert.isTrue(
      axe.testUtils
        .getCheckEvaluate('aria-errormessage')
        .call(checkContext, null, null, vNode)
    );
  });

  it('should return true when aria-invalid is not set', () => {
    const vNode = queryFixture(html`
      <div id="target" aria-errormessage="plain">
        <div id="plain"></div>
      </div>
    `);
    assert.isTrue(
      axe.testUtils
        .getCheckEvaluate('aria-errormessage')
        .call(checkContext, null, null, vNode)
    );
  });

  it('should return true when aria-invalid=false', () => {
    const vNode = queryFixture(html`
      <div id="target" aria-errormessage="plain" aria-invalid="false">
        <div id="plain"></div>
      </div>
    `);
    assert.isTrue(
      axe.testUtils
        .getCheckEvaluate('aria-errormessage')
        .call(checkContext, null, null, vNode)
    );
  });

  it('returns false when aria-errormessage is empty, if that is not allowed', () => {
    axe.configure({
      standards: {
        ariaAttrs: {
          'aria-errormessage': {
            allowEmpty: false
          }
        }
      }
    });
    const vNode = queryFixture(
      '<div id="target" aria-errormessage=" " aria-invalid="true"></div>'
    );
    assert.isFalse(
      axe.testUtils
        .getCheckEvaluate('aria-errormessage')
        .call(checkContext, null, null, vNode)
    );
  });

  it('should return false when hidden attribute is used', () => {
    const vNode = queryFixture(html`
      <input
        type="text"
        id="target"
        aria-invalid="true"
        aria-errormessage="id-message-1"
      />
      <div id="id-message-1" hidden>Error message 1</div>
    `);
    assert.isFalse(
      axe.testUtils
        .getCheckEvaluate('aria-errormessage')
        .call(checkContext, null, null, vNode)
    );
    assert.deepEqual(checkContext._data, {
      messageKey: 'hidden',
      values: ['id-message-1']
    });
  });

  it('should return false when display: "none" is used', () => {
    const vNode = queryFixture(html`
      <input
        type="text"
        id="target"
        aria-invalid="true"
        aria-errormessage="id-message-1"
      />
      <div id="id-message-1" style="display: none">Error message 1</div>
    `);
    assert.isFalse(
      axe.testUtils
        .getCheckEvaluate('aria-errormessage')
        .call(checkContext, null, null, vNode)
    );
    assert.deepEqual(checkContext._data, {
      messageKey: 'hidden',
      values: ['id-message-1']
    });
  });

  it('should return false when visibility: "hidden" is used', () => {
    const vNode = queryFixture(html`
      <input
        type="text"
        id="target"
        aria-invalid="true"
        aria-errormessage="id-message-1"
      />
      <div id="id-message-1" style="visibility: hidden">Error message 1</div>
    `);
    assert.isFalse(
      axe.testUtils
        .getCheckEvaluate('aria-errormessage')
        .call(checkContext, null, null, vNode)
    );
    assert.deepEqual(checkContext._data, {
      messageKey: 'hidden',
      values: ['id-message-1']
    });
  });

  it('should return false when aria-hidden=true is used', () => {
    const vNode = queryFixture(html`
      <input
        type="text"
        id="target"
        aria-invalid="true"
        aria-errormessage="id-message-1"
      />
      <div id="id-message-1" aria-hidden="true">Error message 1</div>
    `);
    assert.isFalse(
      axe.testUtils
        .getCheckEvaluate('aria-errormessage')
        .call(checkContext, null, null, vNode)
    );
    assert.deepEqual(checkContext._data, {
      messageKey: 'hidden',
      values: ['id-message-1']
    });
  });

  it('should return true when aria-hidden=false is used', () => {
    const vNode = queryFixture(html`
      <input
        type="text"
        id="target"
        aria-invalid="true"
        aria-errormessage="id-message-1"
      />
      <div id="id-message-1" aria-live="assertive" aria-hidden="false">
        Error message 1
      </div>
    `);
    assert.isTrue(
      axe.testUtils
        .getCheckEvaluate('aria-errormessage')
        .call(checkContext, null, null, vNode)
    );
  });

  it('should return true when no hidden functionality is used', () => {
    const vNode = queryFixture(html`
      <input
        type="text"
        id="target"
        aria-invalid="true"
        aria-errormessage="id-message-1"
      />
      <div id="id-message-1" aria-live="assertive">Error message 1</div>
    `);
    assert.isTrue(
      axe.testUtils
        .getCheckEvaluate('aria-errormessage')
        .call(checkContext, null, null, vNode)
    );
  });

  it('should return undefined if aria-errormessage value crosses shadow boundary', () => {
    const params = checkSetup(
      html`<div id="target" aria-errormessage="live" aria-invalid="true">
        <template shadowrootmode="open">
          <div id="live" aria-live="assertive"></div>
        </template>
      </div>`
    );
    assert.isUndefined(
      axe.testUtils
        .getCheckEvaluate('aria-errormessage')
        .apply(checkContext, params)
    );
  });

  it('should return false if aria-errormessage and invalid reference are both inside shadow dom', () => {
    const params = checkSetup(
      html`<div>
        <template shadowrootmode="open">
          <div id="target" aria-errormessage="live" aria-invalid="true"></div>
          <div id="live"></div>
        </template>
      </div>`
    );
    assert.isFalse(
      axe.testUtils
        .getCheckEvaluate('aria-errormessage')
        .apply(checkContext, params)
    );
  });

  it('should return true if aria-errormessage and valid reference are both inside shadow dom', () => {
    const params = checkSetup(
      html`<div>
        <template shadowrootmode="open">
          <div id="target" aria-errormessage="live" aria-invalid="true"></div>
          <div id="live" aria-live="assertive"></div>
        </template>
      </div>`
    );
    assert.isTrue(
      axe.testUtils
        .getCheckEvaluate('aria-errormessage')
        .apply(checkContext, params)
    );
  });

  describe('live regions', () => {
    const checkEvaluate = axe.testUtils.getCheckEvaluate('aria-errormessage');

    for (const [title, markup] of Object.entries({
      'a message inside aria-live=polite': `<input id="target" aria-invalid="true" aria-errormessage="err" /><div aria-live="polite"><div id="err">Enter your name</div></div>`,
      'a message with role=status': `<input id="target" aria-invalid="true" aria-errormessage="err" /><div id="err" role="status">Enter your name</div>`,
      'a message with role=log': `<input id="target" aria-invalid="true" aria-errormessage="err" /><div id="err" role="log">Enter your name</div>`,
      'a message in an output element': `<input id="target" aria-invalid="true" aria-errormessage="err" /><output id="err">Enter your name</output>`,
      'a message with role=alert and an empty aria-live': `<input id="target" aria-invalid="true" aria-errormessage="err" /><div id="err" role="alert" aria-live="">Enter your name</div>`,
      'a live region in the same form that repeats the message': `<form><input id="target" aria-invalid="true" aria-errormessage="err" /><div id="err">Enter your name</div><div role="status">Enter your name</div></form>`,
      'a live region that repeats the message': `<input id="target" aria-invalid="true" aria-errormessage="err" /><div id="err">Enter your name</div><div role="alert" aria-live="">Errors: Enter your name</div>`,
      'a live region that repeats the message in a list': `<input id="target" aria-invalid="true" aria-errormessage="err" /><div id="err">Enter your name.</div><ul role="alert"><li>Enter your name</li><li>Enter your age</li></ul>`,
      'a live region that repeats a message of one word': `<input id="target" aria-invalid="true" aria-errormessage="err" /><div id="err">Required</div><div role="alert">Required</div>`,
      'a live region that repeats a message in a language without spaces': `<input id="target" aria-invalid="true" aria-errormessage="err" /><div id="err">名前は必須です</div><div role="alert">エラー：名前は必須です</div>`
    })) {
      it(`should return true for ${title}`, () => {
        const vNode = queryFixture(markup);
        assert.isTrue(checkEvaluate.call(checkContext, null, null, vNode));
      });
    }

    for (const [title, markup] of Object.entries({
      'an error summary in the same form': `<form><div role="alert">The form has 1 error</div><input id="target" aria-invalid="true" aria-errormessage="err" /><div id="err">Enter your name</div></form>`,
      'a live region about something else in the same form': `<form><input id="target" aria-invalid="true" aria-errormessage="err" /><div id="err">Enter your name</div><div role="status">Cart is empty</div></form>`,
      'a live region outside of the form': `<form><input id="target" aria-invalid="true" aria-errormessage="err" /><div id="err">Enter your name</div></form><div aria-live="polite">Slide 1</div>`,
      'a live region when there is no form': `<input id="target" aria-invalid="true" aria-errormessage="err" /><div id="err">Enter your name</div><div role="log">Chat</div>`,
      'an empty live region in the same form': `<form><div role="alert"></div><input id="target" aria-invalid="true" aria-errormessage="err" /><div id="err">Enter your name</div></form>`,
      'an empty message and a live region with content': `<input id="target" aria-invalid="true" aria-errormessage="err" /><div id="err"></div><div role="status">Saved</div>`,
      'a live region that starts with the message of one word': `<input id="target" aria-invalid="true" aria-errormessage="err" /><div id="err">Required</div><div role="status">Required fields are marked with *</div>`,
      'a live region that starts with the only word of the message': `<input id="target" aria-invalid="true" aria-errormessage="err" /><div id="err">Required *</div><div role="status">Required fields are marked with *</div>`,
      'a live region with the message as part of other words': `<input id="target" aria-invalid="true" aria-errormessage="err" /><div id="err">Required field</div><div role="status">Required fields are marked with *</div>`,
      'a live region with a longer word in a language without spaces': `<input id="target" aria-invalid="true" aria-errormessage="err" /><div id="err">必須</div><div role="status">必須項目には印が付いています</div>`
    })) {
      it(`should return undefined for ${title}`, () => {
        const vNode = queryFixture(markup);
        assert.isUndefined(checkEvaluate.call(checkContext, null, null, vNode));
        assert.deepEqual(checkContext._data, {
          messageKey: 'liveRegion',
          values: ['err']
        });
      });
    }

    for (const [title, markup] of Object.entries({
      'no live region': `<input id="target" aria-invalid="true" aria-errormessage="err" /><div id="err">Enter your name</div>`,
      'a live region that is hidden': `<input id="target" aria-invalid="true" aria-errormessage="err" /><div id="err">Enter your name</div><div role="alert" aria-hidden="true">Enter your name</div><div aria-live="polite" hidden>Enter your name</div>`,
      'a live region with aria-live=off': `<input id="target" aria-invalid="true" aria-errormessage="err" /><div id="err">Enter your name</div><div role="status" aria-live="off">Enter your name</div>`,
      'a message inside role=status with aria-live=off': `<input id="target" aria-invalid="true" aria-errormessage="err" /><div role="status" aria-live="off"><div id="err">Enter your name</div></div>`
    })) {
      it(`should return false for ${title}`, () => {
        const vNode = queryFixture(markup);
        assert.isFalse(checkEvaluate.call(checkContext, null, null, vNode));
      });
    }
  });

  describe('SerialVirtualNode', () => {
    it('should return undefined', () => {
      const vNode = new axe.SerialVirtualNode({
        nodeName: 'div',
        attributes: {
          'aria-invalid': 'true',
          'aria-errormessage': 'test'
        }
      });
      assert.isUndefined(
        axe.testUtils
          .getCheckEvaluate('aria-errormessage')
          .call(checkContext, null, null, vNode)
      );
      assert.deepEqual(checkContext._data, {
        messageKey: 'idrefs',
        values: ['test']
      });
    });
  });
});
