describe('axe.utils.processMessage', () => {
  const original = axe._audit;

  beforeEach(() => {
    axe._audit = {
      data: {
        incompleteFallbackMessage: 'fallback message'
      }
    };
  });

  after(() => {
    axe._audit = original;
  });

  it('should replace the same properties in each message', () => {
    const message = '${data.one} ${data.two} ${data.one}';
    const { processMessage } = axe.utils;
    assert.equal(processMessage(message, { one: 1, two: 2 }), '1 2 1');
    assert.equal(processMessage(message, { two: 'b', one: 'a' }), 'a b a');
  });

  it('should replace a ${data}', () => {
    const message = 'Hello ${data}';
    const output = axe.utils.processMessage(message, 'World!');
    assert.equal(output, 'Hello World!');
  });

  it('should replace a ${data} with the id of a data object', () => {
    const output = axe.utils.processMessage('Hello ${data}', { id: 'World!' });
    assert.equal(output, 'Hello World!');
  });

  it('should not interpret a placeholder in inserted text as the id', () => {
    const output = axe.utils.processMessage('${data}: ${data.text}', {
      id: 'item',
      text: 'Got ${data}'
    });
    assert.equal(output, 'item: Got ${data}');
  });

  it('should replace property names containing spaces', () => {
    const output = axe.utils.processMessage('got ${ data.my prop }', {
      'my prop': 'X'
    });
    assert.equal(output, 'got X');
  });

  it('matches literal keys with trailing spaces, braces and punctuation', () => {
    const output = axe.utils.processMessage(
      'Got ${data.key }, ${data.a}b}, ${data.x+y}, ${data.xxy}',
      { 'key ': 'ok', 'a}b': 'word', 'x+y': '${data.key }' }
    );
    assert.equal(output, 'Got ok, word, ${data.key }, ${data.xxy}');
  });

  it('uses the id even when there are no enumerable keys', () => {
    const data = Object.create({ id: 'item' });
    assert.equal(axe.utils.processMessage('${data}', data), 'item');
  });

  it('should not substitute non-enumerable array properties', () => {
    const output = axe.utils.processMessage('${data.length}', ['a', 'b']);
    assert.equal(output, '${data.length}');
  });

  it('should replace a ${ data } (with whitespace)', () => {
    const message = 'Hello ${ data }';
    const output = axe.utils.processMessage(message, 'World!');
    assert.equal(output, 'Hello World!');
  });

  it('should replace ${data.prop}', () => {
    const message = 'Hello ${data.world}';
    const output = axe.utils.processMessage(message, { world: 'World!' });
    assert.equal(output, 'Hello World!');
  });

  it('should replace ${data.prop}', () => {
    const message = 'Hello ${data.world}';
    const output = axe.utils.processMessage(message, { world: undefined });
    assert.equal(output, 'Hello ');
  });

  it('should replace ${ data.prop } (with whitespace)', () => {
    const message = 'Hello ${ data.world }';
    const output = axe.utils.processMessage(message, { world: 'World!' });
    assert.equal(output, 'Hello World!');
  });

  it('should separate the values of an array ${data.prop} with a comma and a space', () => {
    const message = '${data.prohibited} attributes are not allowed';
    const output = axe.utils.processMessage(message, {
      prohibited: ['aria-label', 'aria-labelledby']
    });
    assert.equal(
      output,
      'aria-label, aria-labelledby attributes are not allowed'
    );
  });

  describe('data is array', () => {
    it('should replace ${data.values} with comma separated list of values', () => {
      const message = 'Output: ${data.values}';
      const output = axe.utils.processMessage(message, ['one', 'two']);
      assert.equal(output, 'Output: one, two');
    });

    it('should handle singular message', () => {
      const message = {
        singular: 'Singular message: ${data.values}',
        plural: 'Plural messages: ${ data.values }'
      };
      const output = axe.utils.processMessage(message, ['one']);
      assert.equal(output, 'Singular message: one');
    });

    it('should handle plural message', () => {
      const message = {
        singular: 'Singular message: ${data.values}',
        plural: 'Plural messages: ${ data.values }'
      };
      const output = axe.utils.processMessage(message, ['one', 'two']);
      assert.equal(output, 'Plural messages: one, two');
    });
  });

  describe('message is object', () => {
    it('should handle message based on messageKey', () => {
      const message = {
        prop1: 'prop1 message',
        prop2: 'prop2 message'
      };
      const output = axe.utils.processMessage(message, { messageKey: 'prop2' });
      assert.equal(output, 'prop2 message');
    });

    it('should replace ${data}', () => {
      const message = {
        prop1: 'prop1 message',
        prop2: '${data.world} message'
      };
      const output = axe.utils.processMessage(message, {
        messageKey: 'prop2',
        world: 'World!'
      });
      assert.equal(output, 'World! message');
    });

    it('should use default message', () => {
      const message = {
        default: 'default message',
        prop1: 'prop1 message',
        prop2: 'prop2 message'
      };
      const output = axe.utils.processMessage(message);
      assert.equal(output, 'default message');
    });

    it('should use fallback message if no default', () => {
      const message = {
        prop1: 'prop1 message',
        prop2: 'prop2 message'
      };
      const output = axe.utils.processMessage(message);
      assert.equal(output, 'fallback message');
    });
  });
});
