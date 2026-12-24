describe('axe.utils.memoize', () => {
  it('should add the function to axe._memoizedFns', () => {
    const length = axe._memoizedFns.length;

    axe.utils.memoize(function myFn() {});
    assert.equal(axe._memoizedFns.length, length + 1);
  });

  it('should pass options through to memoizee', () => {
    let calls = 0;
    const memoized = axe.utils.memoize(
      function myFn(vNode) {
        calls++;
        return `${vNode}#${calls}`;
      },
      { primitive: true }
    );

    // distinct objects that stringify alike share a cache entry only in
    // primitive mode; otherwise memoizee keys on object identity and the
    // second call runs the function again, returning node-1#2
    assert.equal(memoized({ toString: () => 'node-1' }), 'node-1#1');
    assert.equal(memoized({ toString: () => 'node-1' }), 'node-1#1');
  });

  describe('without parameters', () => {
    it('keeps the result until a clear', () => {
      let count = 0;
      const memoized = axe.utils.memoize(() => ({ count: ++count }));
      const result = memoized();
      assert.equal(result.count, 1);
      assert.strictEqual(memoized(), result);
      memoized.clear();
      assert.equal(memoized().count, 2);
    });

    it('keeps an undefined result', () => {
      const fn = sinon.spy();
      const memoized = axe.utils.memoize(() => fn());
      assert.isUndefined(memoized());
      assert.isUndefined(memoized());
      assert.isTrue(fn.calledOnce);
    });

    it('does not keep an error', () => {
      const fn = sinon.stub().returns('ok');
      fn.onFirstCall().throws(new Error('first'));
      const memoized = axe.utils.memoize(() => fn());
      assert.throws(memoized, 'first');
      assert.equal(memoized(), 'ok');
    });

    it('does not use the result for a function with a parameter', () => {
      const memoized = axe.utils.memoize(value => [value]);
      assert.deepEqual(memoized(), [undefined]);
      assert.deepEqual(memoized('a'), ['a']);
      assert.deepEqual(memoized(null), [null]);
    });
  });

  describe('with a virtual node', () => {
    const { memoize, memoizeDuringRun } = axe.utils;
    let vNode;

    beforeEach(() => {
      vNode = new axe.SerialVirtualNode({ nodeName: 'div' });
    });

    it('keeps a result for each value of the second argument', () => {
      const fn = sinon.spy((node, key) => ({ key }));
      const memoized = memoize((node, key) => fn(node, key), {
        primitive: true
      });
      const keys = [undefined, false, true, '', ':before', ':after'];
      const results = keys.map(key => memoized(vNode, key));
      assert.deepEqual(
        results.map(({ key }) => key),
        keys
      );
      keys.forEach((key, i) => {
        assert.strictEqual(memoized(vNode, key), results[i]);
      });
      assert.equal(fn.callCount, keys.length);
    });

    it('keeps the results of each function and node apart', () => {
      const other = new axe.SerialVirtualNode({ nodeName: 'span' });
      const getName = memoize(node => node.props.nodeName);
      const getType = memoize(node => node.props.nodeType);
      assert.equal(getName(vNode), 'div');
      assert.equal(getName(other), 'span');
      assert.equal(getType(vNode), 1);
      assert.equal(getName(vNode), 'div');
    });

    it('keeps an undefined result', () => {
      const fn = sinon.spy();
      const memoized = memoize(node => fn(node));
      assert.isUndefined(memoized(vNode));
      assert.isUndefined(memoized(vNode));
      assert.isTrue(fn.calledOnce);
    });

    it('uses a third argument in the key', () => {
      const memoized = memoize((node, name, options) => [name, options]);
      const options = {};
      assert.deepEqual(memoized(vNode, 'a'), ['a', undefined]);
      assert.deepEqual(memoized(vNode, 'a', options), ['a', options]);
      assert.deepEqual(memoized(vNode, 'a', 1), ['a', 1]);
      assert.strictEqual(
        memoized(vNode, 'a', options),
        memoized(vNode, 'a', options)
      );
    });

    it('runs the function again after a clear', () => {
      let count = 0;
      const memoized = memoize(node => `${node.props.nodeName}${++count}`);
      assert.equal(memoized(vNode), 'div1');
      memoized.clear();
      assert.equal(memoized(vNode), 'div2');
    });

    it('memoizeDuringRun keeps results only during a run', () => {
      let count = 0;
      const memoized = memoizeDuringRun(() => ++count);
      assert.equal(memoized(vNode), 1);
      assert.equal(memoized(vNode), 2);
      axe._cache.set('isRunning', true);
      assert.equal(memoized(vNode), 3);
      assert.equal(memoized(vNode), 3);
    });

    it('memoizeByTree runs the function again when the tree has grown', () => {
      let count = 0;
      const memoized = axe.utils.memoizeByTree(() => ++count);
      axe._cache.set('isRunning', true);
      assert.equal(memoized(vNode), 1);
      assert.equal(memoized(vNode), 1);
      axe._cache.set('hasGrownTree', true);
      assert.equal(memoized(vNode), 2);
      assert.equal(memoized(vNode), 2);
    });
  });
});
