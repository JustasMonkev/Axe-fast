describe('axe.runVirtualRule', () => {
  beforeEach(() => {
    axe._load({
      rules: [
        {
          id: 'test',
          selector: '*',
          none: ['fred']
        }
      ],
      checks: [
        {
          id: 'fred',
          evaluate: () => {
            return true;
          }
        }
      ]
    });
  });

  afterEach(() => {
    axe._audit = null;
  });

  it('should throw if the rule does not exist', () => {
    axe._audit.rules = [];
    function fn() {
      axe.runVirtualRule('aria-roles', { nodeName: 'div' });
    }

    assert.throws(fn);
  });

  it('should modify the rule to not excludeHidden', () => {
    axe._audit.rules = [
      {
        id: 'aria-roles',
        excludeHidden: true,
        after: result => result,
        runSync: function () {
          assert.isFalse(this.excludeHidden);

          return {
            id: 'aria-roles',
            nodes: []
          };
        }
      }
    ];

    axe.runVirtualRule('aria-roles', { nodeName: 'div' });
  });

  it('should not modify the original rule', () => {
    axe._audit.rules = [
      {
        id: 'aria-roles',
        excludeHidden: true,
        after: result => result,
        runSync: function () {
          assert.notEqual(this, axe._audit.rules[0]);

          return {
            id: 'aria-roles',
            nodes: []
          };
        }
      }
    ];

    axe.runVirtualRule('aria-roles', { nodeName: 'div' });
  });

  it('should call rule.runSync', () => {
    let called = false;
    axe._audit.rules = [
      {
        id: 'aria-roles',
        after: result => result,
        runSync: () => {
          called = true;
          return {
            id: 'aria-roles',
            nodes: []
          };
        }
      }
    ];

    axe.runVirtualRule('aria-roles', { nodeName: 'div' });
    assert.isTrue(called);
  });

  it('should run the after methods of the checks', () => {
    axe._load({
      rules: [{ id: 'after-test', selector: '*', any: ['after-check'] }],
      checks: [
        {
          id: 'after-check',
          evaluate: () => false,
          after: results => {
            results.forEach(checkResult => {
              checkResult.result = true;
            });
            return results;
          }
        }
      ]
    });

    const results = axe.runVirtualRule('after-test', { nodeName: 'div' });
    assert.lengthOf(results.violations, 0);
    assert.lengthOf(results.passes, 1);
  });

  describe('when an after method throws', () => {
    beforeEach(() => {
      axe._load({
        rules: [{ id: 'after-test', selector: '*', any: ['after-check'] }],
        checks: [
          {
            id: 'after-check',
            evaluate: () => false,
            after: () => {
              throw new Error('after failed');
            }
          }
        ]
      });
    });

    it('should return an incomplete result with the error', () => {
      const results = axe.runVirtualRule('after-test', { nodeName: 'div' });
      assert.lengthOf(results.violations, 0);
      assert.lengthOf(results.incomplete, 1);

      const ruleResult = results.incomplete[0];
      assert.include(ruleResult.error.message, 'after failed');
      assert.lengthOf(ruleResult.nodes, 1);
      assert.isNull(ruleResult.nodes[0].node);
      assert.equal(ruleResult.nodes[0].none[0].id, 'error-occurred');
    });

    it('should throw the error when debug is set', () => {
      assert.throws(() => {
        axe.runVirtualRule('after-test', { nodeName: 'div' }, { debug: true });
      }, 'after failed');
    });
  });

  describe('context', () => {
    const { Context } = axe._thisWillBeDeletedDoNotUse.base;
    it('passes context with vNode included to rule.runSync', () => {
      const node = new axe.SerialVirtualNode({ nodeName: 'div' });
      axe._audit.rules = [
        {
          id: 'aria-roles',
          after: result => result,
          runSync: context => {
            assert.equal(typeof context, 'object');
            assert.isTrue(Array.isArray(context.include));
            assert.equal(context.include[0], node);

            return {
              id: 'aria-roles',
              nodes: []
            };
          }
        }
      ];

      axe.runVirtualRule('aria-roles', node);
    });

    it('has all properties a normal context has', () => {
      const contextProps = Object.entries(new Context())
        .filter(arg => typeof arg[1] !== 'function')
        .map(([key]) => key)
        .sort();

      const node = new axe.SerialVirtualNode({ nodeName: 'div' });
      axe._audit.rules = [
        {
          id: 'aria-roles',
          after: result => result,
          runSync: context => {
            const virtualContextProps = Object.keys(context).sort();
            assert.deepEqual(virtualContextProps, contextProps);
            return {
              id: 'aria-roles',
              nodes: []
            };
          }
        }
      ];
      axe.runVirtualRule('aria-roles', node);
    });
  });

  it('should pass through options to rule.runSync', () => {
    axe._audit.rules = [
      {
        id: 'aria-roles',
        after: result => result,
        runSync: (context, options) => {
          assert.equal(options.foo, 'bar');

          return {
            id: 'aria-roles',
            nodes: []
          };
        }
      }
    ];

    axe.runVirtualRule('aria-roles', { nodeName: 'div' }, { foo: 'bar' });
  });

  it('should convert a serialised node into a VirtualNode', () => {
    const serialNode = {
      nodeName: 'div',
      foo: 'bar',
      attributes: {
        bar: 'baz'
      }
    };
    axe._audit.rules = [
      {
        id: 'aria-roles',
        after: result => result,
        runSync: context => {
          const node = context.include[0];
          assert.instanceOf(node, axe.AbstractVirtualNode);
          assert.equal(node.props.foo, 'bar');
          assert.equal(node.attr('bar'), 'baz');

          return {
            id: 'aria-roles',
            nodes: []
          };
        }
      }
    ];

    axe.runVirtualRule('aria-roles', serialNode);
  });

  describe('axe._tree', () => {
    let tree;
    beforeEach(() => {
      axe._audit.rules = [
        {
          id: 'tree-test',
          after: result => result,
          runSync: () => {
            tree = axe._tree;
            return { id: 'tree-test', nodes: [] };
          }
        }
      ];
    });

    afterEach(() => {
      axe.teardown();
    });

    it('is the virtual node while the rule runs', () => {
      const node = new axe.SerialVirtualNode({ nodeName: 'div' });
      axe.runVirtualRule('tree-test', node);
      assert.deepEqual(tree, [node]);
      assert.isUndefined(axe._tree);
    });

    it('is unset when the rule throws', () => {
      axe._audit.rules[0].runSync = () => {
        throw new Error('run failed');
      };
      assert.throws(() => {
        axe.runVirtualRule('tree-test', { nodeName: 'div' });
      }, 'run failed');
      assert.isUndefined(axe._tree);
    });

    it('is kept when axe is set up', () => {
      axe.setup();
      const setupTree = axe._tree;
      axe.runVirtualRule('tree-test', { nodeName: 'div' });
      assert.equal(tree, setupTree);
      assert.equal(axe._tree, setupTree);
    });
  });

  it('should return correct structure', () => {
    const results = axe.runVirtualRule('test', { nodeName: 'div' });
    assert.isDefined(results.violations);
    assert.isDefined(results.passes);
    assert.isDefined(results.incomplete);
    assert.isDefined(results.inapplicable);
    assert.isDefined(results.testEngine);
    assert.isDefined(results.toolOptions);
  });
});
