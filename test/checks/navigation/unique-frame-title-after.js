/*eslint indent: 0*/
describe('unique-frame-title-after', () => {
  const checkContext = axe.testUtils.MockCheckContext();

  afterEach(() => {
    checkContext.reset();
  });

  function getResults(data) {
    return checks['unique-frame-title']
      .after(data.map(([name, url]) => ({ data: { name, url } })))
      .map(({ result }) => result);
  }

  it('should be false for a name that only appears once', () => {
    assert.deepEqual(
      getResults([
        ['bananas', null],
        ['monkeys', '/1'],
        ['bananas', null],
        ['apples', null],
        ['monkeys', '/2']
      ]),
      [true, true, true, false, true]
    );
  });

  it('should be false for frames with the same name and url', () => {
    assert.deepEqual(
      getResults([
        ['bananas', '/1'],
        ['bananas', '/1'],
        ['bananas', '/1']
      ]),
      [false, false, false]
    );
  });

  it('should be true for all frames with the same name if one url is different', () => {
    assert.deepEqual(
      getResults([
        ['bananas', '/1'],
        ['bananas', '/1'],
        ['bananas', '/2'],
        ['monkeys', '/1'],
        ['monkeys', null]
      ]),
      [true, true, true, true, true]
    );
  });
});
