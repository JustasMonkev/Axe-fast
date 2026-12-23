/* global sinon */

describe('fake timers', () => {
  let clock;

  afterEach(() => {
    clock?.runAll();
    clock?.restore();
  });

  it('resolves a full run when fake timers are installed after axe loads', async () => {
    clock = sinon.useFakeTimers();
    const results = await axe.run();
    assert.isObject(results);
  });
});
