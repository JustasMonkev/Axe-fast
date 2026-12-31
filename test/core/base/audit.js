describe('Audit', () => {
  const html = axe.testUtils.html;
  const Audit = axe._thisWillBeDeletedDoNotUse.base.Audit;
  const Rule = axe._thisWillBeDeletedDoNotUse.base.Rule;
  const externalAPIs = axe.externalAPIs;
  const ver = axe.version.substring(0, axe.version.lastIndexOf('.'));
  const { fixtureSetup, captureError } = axe.testUtils;
  let audit;
  const isNotCalled = err => {
    throw err || new Error('Reject should not be called');
  };
  const noop = () => {};

  const assertEqualRuleError = (actual, expect) => {
    assert.include(actual.message, expect.message);
    assert.equal(actual.stack, expect.stack);
    assert.equal(actual.name, expect.name);
  };

  const assertErrorResults = (result, error, selector) => {
    assert.equal(result.result, 'cantTell');
    assertEqualRuleError(result.error, error);

    assert.lengthOf(result.nodes, 1);
    const node1 = result.nodes[0];
    assert.isEmpty(node1.any);
    assert.isEmpty(node1.all);
    assert.include(node1.node.selector, selector);

    assert.lengthOf(node1.none, 1);
    const none = node1.none[0];
    assert.equal(none.id, 'error-occurred');
    assert.equal(none.result, undefined);
    assert.isDefined(none.data);
    assertEqualRuleError(none.data, error);
    assert.lengthOf(none.relatedNodes, 0);
  };

  const mockChecks = [
    {
      id: 'positive1-check1',
      evaluate: () => true
    },
    {
      id: 'positive2-check1',
      evaluate: () => true
    },
    {
      id: 'negative1-check1',
      evaluate: () => true
    },
    {
      id: 'positive3-check1',
      evaluate: () => true
    }
  ];

  const mockRules = [
    {
      id: 'positive1',
      selector: 'input',
      tags: ['positive'],
      any: [
        {
          id: 'positive1-check1'
        }
      ]
    },
    {
      id: 'positive2',
      selector: '#monkeys',
      tags: ['positive'],
      any: ['positive2-check1']
    },
    {
      id: 'negative1',
      selector: 'div',
      tags: ['negative'],
      none: ['negative1-check1']
    },
    {
      id: 'positive3',
      selector: 'blink',
      tags: ['positive'],
      any: ['positive3-check1']
    }
  ];

  const fixture = document.getElementById('fixture');
  let origAuditRun;
  let origUtils;
  beforeEach(() => {
    audit = new Audit();
    mockRules.forEach(r => {
      audit.addRule(r);
    });
    mockChecks.forEach(c => {
      audit.addCheck(c);
    });
    origAuditRun = audit.run;
    origUtils = axe.utils;
    axe._audit = audit;
  });

  afterEach(() => {
    // reset elementInternals
    externalAPIs({
      getElementInternals: null,
      elementInternalsTimeout: null
    });
    axe.teardown();
    audit.run = origAuditRun;
    axe.utils = origUtils;
  });

  it('should be a function', () => {
    assert.isFunction(Audit);
  });

  describe('defaults', () => {
    it('should set noHtml', () => {
      audit = new Audit();
      assert.isFalse(audit.noHtml);
    });

    it('should set allowedOrigins', () => {
      audit = new Audit();
      assert.deepEqual(audit.allowedOrigins, [window.location.origin]);
    });
  });

  describe('Audit#_constructHelpUrls', () => {
    it('should create default help URLS', () => {
      audit = new Audit();
      audit.addRule({
        id: 'target',
        matches: 'function () {return "hello";}',
        selector: 'bob'
      });
      assert.lengthOf(audit.rules, 1);
      assert.equal(audit.data.rules.target, undefined);
      audit._constructHelpUrls();
      assert.deepEqual(audit.data.rules.target, {
        helpUrl: `https://dequeuniversity.com/rules/axe/${ver}/target?application=axeAPI`
      });
    });
    it('should use changed branding', () => {
      audit = new Audit();
      audit.addRule({
        id: 'target',
        matches: 'function () {return "hello";}',
        selector: 'bob'
      });
      assert.lengthOf(audit.rules, 1);
      assert.equal(audit.data.rules.target, undefined);
      audit.brand = 'thing';
      audit._constructHelpUrls();
      assert.deepEqual(audit.data.rules.target, {
        helpUrl: `https://dequeuniversity.com/rules/thing/${ver}/target?application=axeAPI`
      });
    });
    it('should use changed application', () => {
      audit = new Audit();
      audit.addRule({
        id: 'target',
        matches: 'function () {return "hello";}',
        selector: 'bob'
      });
      assert.lengthOf(audit.rules, 1);
      assert.equal(audit.data.rules.target, undefined);
      audit.application = 'thing';
      audit._constructHelpUrls();
      assert.deepEqual(audit.data.rules.target, {
        helpUrl: `https://dequeuniversity.com/rules/axe/${ver}/target?application=thing`
      });
    });

    it('does not override helpUrls of different products', () => {
      audit = new Audit();
      audit.addRule({
        id: 'target1',
        matches: 'function () {return "hello";}',
        selector: 'bob',
        metadata: {
          helpUrl: `https://dequeuniversity.com/rules/myproject/${ver}/target1?application=axeAPI`
        }
      });
      audit.addRule({
        id: 'target2',
        matches: 'function () {return "hello";}',
        selector: 'bob'
      });

      assert.equal(
        audit.data.rules.target1.helpUrl,
        `https://dequeuniversity.com/rules/myproject/${ver}/target1?application=axeAPI`
      );
      assert.isUndefined(audit.data.rules.target2);

      assert.lengthOf(audit.rules, 2);
      audit.brand = 'thing';
      audit._constructHelpUrls();

      assert.equal(
        audit.data.rules.target1.helpUrl,
        `https://dequeuniversity.com/rules/myproject/${ver}/target1?application=axeAPI`
      );
      assert.equal(
        audit.data.rules.target2.helpUrl,
        `https://dequeuniversity.com/rules/thing/${ver}/target2?application=axeAPI`
      );
    });

    it('understands prerelease type version numbers', () => {
      const tempVersion = axe.version;
      audit = new Audit();
      audit.addRule({
        id: 'target',
        matches: 'function () {return "hello";}',
        selector: 'bob'
      });

      axe.version = '3.2.1-alpha.0';
      audit._constructHelpUrls();

      axe.version = tempVersion;
      assert.equal(
        audit.data.rules.target.helpUrl,
        'https://dequeuniversity.com/rules/axe/3.2/target?application=axeAPI'
      );
    });

    it('matches major release versions', () => {
      const tempVersion = axe.version;
      audit = new Audit();
      audit.addRule({
        id: 'target',
        matches: 'function () {return "hello";}',
        selector: 'bob'
      });

      axe.version = '1.0.0';
      audit._constructHelpUrls();

      axe.version = tempVersion;
      assert.equal(
        audit.data.rules.target.helpUrl,
        'https://dequeuniversity.com/rules/axe/1.0/target?application=axeAPI'
      );
    });
    it('sets the lang query if locale has been set', () => {
      audit = new Audit();
      audit.addRule({
        id: 'target',
        matches: 'function () {return "hello";}',
        selector: 'bob'
      });
      audit.applyLocale({
        lang: 'de'
      });
      assert.lengthOf(audit.rules, 1);
      assert.equal(audit.data.rules.target, undefined);
      audit._constructHelpUrls();
      assert.deepEqual(audit.data.rules.target, {
        helpUrl: `https://dequeuniversity.com/rules/axe/${ver}/target?application=axeAPI&lang=de`
      });
    });
  });

  describe('Audit#setBranding', () => {
    it('should change the brand', () => {
      audit = new Audit();
      assert.equal(audit.brand, 'axe');
      assert.equal(audit.application, 'axeAPI');
      audit.setBranding({
        brand: 'thing'
      });
      assert.equal(audit.brand, 'thing');
      assert.equal(audit.application, 'axeAPI');
    });
    it('should change the application', () => {
      audit = new Audit();
      assert.equal(audit.brand, 'axe');
      assert.equal(audit.application, 'axeAPI');
      audit.setBranding({
        application: 'thing'
      });
      assert.equal(audit.brand, 'axe');
      assert.equal(audit.application, 'thing');
    });
    it('should change the application when passed a string', () => {
      audit = new Audit();
      assert.equal(audit.brand, 'axe');
      assert.equal(audit.application, 'axeAPI');
      audit.setBranding('thing');
      assert.equal(audit.brand, 'axe');
      assert.equal(audit.application, 'thing');
    });
    it('should not replace custom set branding', () => {
      audit = new Audit();
      audit.addRule({
        id: 'target',
        matches: 'function () {return "hello";}',
        selector: 'bob',
        metadata: {
          helpUrl: `https://dequeuniversity.com/rules/customer-x/${ver}/target?application=axeAPI`
        }
      });
      audit.setBranding({
        application: 'thing',
        brand: 'other'
      });
      assert.equal(
        audit.data.rules.target.helpUrl,
        `https://dequeuniversity.com/rules/customer-x/${ver}/target?application=axeAPI`
      );
    });
  });

  describe('Audit#addRule', () => {
    it('should override existing rule', () => {
      audit = new Audit();
      audit.addRule({
        id: 'target',
        matches: 'function () {return "hello";}',
        selector: 'bob'
      });
      assert.lengthOf(audit.rules, 1);
      assert.equal(audit.rules[0].selector, 'bob');
      assert.equal(audit.rules[0].matches(), 'hello');

      audit.addRule({
        id: 'target',
        selector: 'fred'
      });

      assert.lengthOf(audit.rules, 1);
      assert.equal(audit.rules[0].selector, 'fred');
      assert.equal(audit.rules[0].matches(), 'hello');
    });
    it('should otherwise push new rule', () => {
      audit = new Audit();
      audit.addRule({
        id: 'target',
        selector: 'bob'
      });
      assert.lengthOf(audit.rules, 1);
      assert.equal(audit.rules[0].id, 'target');
      assert.equal(audit.rules[0].selector, 'bob');

      audit.addRule({
        id: 'target2',
        selector: 'fred'
      });

      assert.lengthOf(audit.rules, 2);
      assert.equal(audit.rules[1].id, 'target2');
      assert.equal(audit.rules[1].selector, 'fred');
    });
  });

  describe('Audit#resetRulesAndChecks', () => {
    it('should override newly created check', () => {
      audit = new Audit();
      assert.equal(audit.checks.target, undefined);
      audit.addCheck({
        id: 'target',
        options: { value: 'jane' }
      });
      assert.ok(audit.checks.target);
      assert.deepEqual(audit.checks.target.options, { value: 'jane' });
      audit.resetRulesAndChecks();
      assert.equal(audit.checks.target, undefined);
    });
    it('should reset locale', () => {
      audit = new Audit();
      assert.equal(audit.lang, 'en');
      audit.applyLocale({
        lang: 'de'
      });
      assert.equal(audit.lang, 'de');
      audit.resetRulesAndChecks();
      assert.equal(audit.lang, 'en');
    });
    it('should reset brand', () => {
      audit = new Audit();
      assert.equal(audit.brand, 'axe');
      audit.setBranding({
        brand: 'test'
      });
      assert.equal(audit.brand, 'test');
      audit.resetRulesAndChecks();
      assert.equal(audit.brand, 'axe');
    });
    it('should reset brand application', () => {
      audit = new Audit();
      assert.equal(audit.application, 'axeAPI');
      audit.setBranding({
        application: 'test'
      });
      assert.equal(audit.application, 'test');
      audit.resetRulesAndChecks();
      assert.equal(audit.application, 'axeAPI');
    });
    it('should reset brand tagExlcude', () => {
      axe._load({});
      assert.deepEqual(axe._audit.tagExclude, ['experimental', 'deprecated']);
      axe.configure({
        tagExclude: ['ninjas']
      });
      axe._audit.resetRulesAndChecks();
      assert.deepEqual(axe._audit.tagExclude, ['experimental', 'deprecated']);
    });

    it('should reset noHtml', () => {
      audit = new Audit();
      audit.noHtml = true;
      audit.resetRulesAndChecks();
      assert.isFalse(audit.noHtml);
    });

    it('should reset allowedOrigins', () => {
      audit = new Audit();
      audit.allowedOrigins = ['hello'];
      audit.resetRulesAndChecks();
      assert.deepEqual(audit.allowedOrigins, [window.location.origin]);
    });
  });

  describe('Audit#addCheck', () => {
    it('should create a new check', () => {
      audit = new Audit();
      assert.equal(audit.checks.target, undefined);
      audit.addCheck({
        id: 'target',
        options: { value: 'jane' }
      });
      assert.ok(audit.checks.target);
      assert.deepEqual(audit.checks.target.options, { value: 'jane' });
    });
    it('should configure the metadata, if passed', () => {
      audit = new Audit();
      assert.equal(audit.checks.target, undefined);
      audit.addCheck({
        id: 'target',
        metadata: { guy: 'bob' }
      });
      assert.ok(audit.checks.target);
      assert.equal(audit.data.checks.target.guy, 'bob');
    });
    it('should reconfigure existing check', () => {
      audit = new Audit();
      const myTest = () => {};
      audit.addCheck({
        id: 'target',
        evaluate: myTest,
        options: { value: 'jane' }
      });

      assert.deepEqual(audit.checks.target.options, { value: 'jane' });

      audit.addCheck({
        id: 'target',
        options: { value: 'fred' }
      });

      assert.equal(audit.checks.target.evaluate, myTest);
      assert.deepEqual(audit.checks.target.options, { value: 'fred' });
    });
    it('should not turn messages into a function', () => {
      audit = new Audit();
      const spec = {
        id: 'target',
        evaluate: 'function () { return "blah";}',
        metadata: {
          messages: {
            fail: 'it failed'
          }
        }
      };
      audit.addCheck(spec);

      assert.equal(typeof audit.checks.target.evaluate, 'function');
      assert.equal(typeof audit.data.checks.target.messages.fail, 'string');
      assert.equal(audit.data.checks.target.messages.fail, 'it failed');
    });

    it('should turn function strings into a function', () => {
      audit = new Audit();
      const spec = {
        id: 'target',
        evaluate: 'function () { return "blah";}',
        metadata: {
          messages: {
            fail: 'function () {return "it failed";}'
          }
        }
      };
      audit.addCheck(spec);

      assert.equal(typeof audit.checks.target.evaluate, 'function');
      assert.equal(typeof audit.data.checks.target.messages.fail, 'function');
      assert.equal(audit.data.checks.target.messages.fail(), 'it failed');
    });
  });

  describe('Audit#setAllowedOrigins', () => {
    it('should set allowedOrigins', () => {
      audit = new Audit();
      audit.setAllowedOrigins([
        'https://deque.com',
        'https://dequeuniversity.com'
      ]);
      assert.deepEqual(audit.allowedOrigins, [
        'https://deque.com',
        'https://dequeuniversity.com'
      ]);
    });

    it('should normalize <same_origin>', () => {
      audit = new Audit();
      audit.setAllowedOrigins(['<same_origin>', 'https://deque.com']);
      assert.deepEqual(audit.allowedOrigins, [
        window.location.origin,
        'https://deque.com'
      ]);
    });

    it('should normalize <unsafe_all_origins>', () => {
      audit = new Audit();
      audit.setAllowedOrigins([
        'https://deque.com',
        '<unsafe_all_origins>',
        '<same_origin>'
      ]);
      assert.deepEqual(audit.allowedOrigins, ['*']);
    });
  });

  describe('Audit#run', () => {
    it('should run all the rules', done => {
      fixtureSetup(html`
        <input aria-label="monkeys" type="text" />
        <div id="monkeys">bananas</div>
        <input aria-labelledby="monkeys" />
        <blink>FAIL ME</blink>
      `);

      audit.run(
        { include: [axe.utils.getFlattenedTree(fixture)[0]] },
        {},
        results => {
          const expected = [
            {
              id: 'positive1',
              result: 'inapplicable',
              pageLevel: false,
              impact: null,
              nodes: '...other tests cover this...'
            },
            {
              id: 'positive2',
              result: 'inapplicable',
              pageLevel: false,
              impact: null,
              nodes: '...other tests cover this...'
            },
            {
              id: 'negative1',
              result: 'inapplicable',
              pageLevel: false,
              impact: null,
              nodes: '...other tests cover this...'
            },
            {
              id: 'positive3',
              result: 'inapplicable',
              pageLevel: false,
              impact: null,
              nodes: '...other tests cover this...'
            }
          ];

          const out = results[0].nodes[0].node.source;
          results.forEach(res => {
            // attribute order is a pain in the lower back in IE, so we're not
            // comparing nodes. Check.run and Rule.run do this.
            res.nodes = '...other tests cover this...';
          });

          assert.deepEqual(JSON.parse(JSON.stringify(results)), expected);
          assert.match(
            out,
            /^<input(\s+type="text"|\s+aria-label="monkeys"){2,}>/
          );
          done();
        },
        isNotCalled
      );
    });

    it('should not run rules disabled by the options', done => {
      audit.run(
        { include: [axe.utils.getFlattenedTree()[0]] },
        {
          rules: {
            positive3: {
              enabled: false
            }
          }
        },
        results => {
          assert.equal(results.length, 3);
          done();
        },
        isNotCalled
      );
    });

    it('should ensure audit.run recieves preload options', done => {
      fixture.innerHTML = '<input aria-label="yo" type="text">';

      audit = new Audit();
      audit.addRule({
        id: 'preload1',
        selector: '*'
      });
      audit.run = function (context, options, resolve, reject) {
        const randomRule = this.rules[0];
        randomRule.run(
          context,
          options,
          ruleResult => {
            ruleResult.OPTIONS_PASSED = options;
            resolve([ruleResult]);
          },
          reject
        );
      };

      const preloadOptions = {
        preload: {
          assets: ['cssom']
        }
      };
      audit.run(
        { include: [axe.utils.getFlattenedTree(fixture)[0]] },
        {
          preload: preloadOptions
        },
        res => {
          assert.isDefined(res);

          assert.lengthOf(res, 1);
          assert.property(res[0], 'OPTIONS_PASSED');

          const optionsPassed = res[0].OPTIONS_PASSED;
          assert.property(optionsPassed, 'preload');
          assert.deepEqual(optionsPassed.preload, preloadOptions);

          // ensure cache is cleared
          assert.isTrue(typeof axe._selectCache === 'undefined');

          done();
        },
        noop
      );
    });

    [
      { selector: 'audio[autoplay]', times: 0 },
      { selector: 'input', times: 1 }
    ].forEach(({ selector, times }) => {
      it(`should preload ${times} times for a rule that selects ${selector}`, done => {
        fixture.innerHTML = '<input aria-label="yo" type="text">';
        const createDocument = sinon.spy(
          document.implementation,
          'createHTMLDocument'
        );
        audit = new Audit();
        audit.addRule({ id: 'preload1', selector, preload: true });
        axe.setup(fixture);
        audit.run(
          { include: [axe._tree[0]] },
          { preload: { assets: ['cssom'] } },
          results => {
            createDocument.restore();
            assert.lengthOf(results, 1);
            assert.equal(createDocument.callCount, times);
            done();
          },
          done
        );
      });
    });

    it.skip('should run rules (that do not need preload) and preload assets simultaneously', done => {
      /**
       * Note:
       * overriding and resolving both check and preload with a delay,
       * but the invoked timestamp should ensure that they were invoked almost immediately
       */

      fixture.innerHTML = '<div id="div1"></div><div id="div2"></div>';

      const runStartTime = new Date();
      const preloadInvokedTime = new Date();
      const noPreloadCheckedInvokedTime = new Date();
      const noPreloadRuleCheckEvaluateInvoked = false;
      const preloadOverrideInvoked = false;

      // override preload method
      axe.utils.preload = options => {
        preloadInvokedTime = new Date();
        preloadOverrideInvoked = true;

        return new Promise((res, rej) => {
          setTimeout(() => {
            res(true);
          }, 2000);
        });
      };

      audit = new Audit();
      // add a rule and check that does not need preload
      audit.addRule({
        id: 'no-preload',
        selector: 'div#div1',
        any: ['no-preload-check'],
        preload: false
      });
      audit.addCheck({
        id: 'no-preload-check',
        evaluate: function (node, options, vNode, context) {
          noPreloadCheckedInvokedTime = new Date();
          noPreloadRuleCheckEvaluateInvoked = true;
          const ready = this.async();
          setTimeout(() => {
            ready(true);
          }, 1000);
        }
      });

      // add a rule which needs preload
      audit.addRule({
        id: 'yes-preload',
        selector: 'div#div2',
        preload: true
      });

      const preloadOptions = {
        preload: {
          assets: ['cssom']
        }
      };

      const allowedDiff = 50;

      audit.run(
        { include: [axe.utils.getFlattenedTree(fixture)[0]] },
        {
          preload: preloadOptions
        },
        results => {
          assert.isDefined(results);
          // assert that check was invoked for rule(s)
          assert.isTrue(noPreloadRuleCheckEvaluateInvoked);
          // assert preload was invoked
          assert.isTrue(preloadOverrideInvoked);
          // assert that time diff(s)
          // assert that run check invoked immediately
          // choosing 5ms as an arbitary number
          assert.isBelow(
            noPreloadCheckedInvokedTime - runStartTime,
            allowedDiff
          );
          // assert that preload  invoked immediately
          assert.isBelow(preloadInvokedTime - runStartTime, allowedDiff);
          // ensure cache is clear
          assert.isTrue(typeof axe._selectCache === 'undefined');
          // done
          done();
        },
        noop
      );
    });

    it.skip('should pass assets from preload to rule check that needs assets as context', done => {
      fixture.innerHTML = '<div id="div1"></div><div id="div2"></div>';

      const yesPreloadRuleCheckEvaluateInvoked = false;
      const preloadOverrideInvoked = false;

      const preloadData = {
        data: 'you got it!'
      };
      // override preload method
      axe.utils.preload = options => {
        preloadOverrideInvoked = true;
        return Promise.resolve({
          cssom: preloadData
        });
      };

      audit = new Audit();
      // add a rule and check that does not need preload
      audit.addRule({
        id: 'no-preload',
        selector: 'div#div1',
        preload: false
      });
      // add a rule which needs preload
      audit.addRule({
        id: 'yes-preload',
        selector: 'div#div2',
        preload: true,
        any: ['yes-preload-check']
      });
      audit.addCheck({
        id: 'yes-preload-check',
        evaluate: function (node, options, vNode, context) {
          yesPreloadRuleCheckEvaluateInvoked = true;
          this.data(context);
          return true;
        }
      });

      const preloadOptions = {
        preload: {
          assets: ['cssom']
        }
      };
      audit.run(
        { include: [axe.utils.getFlattenedTree(fixture)[0]] },
        {
          preload: preloadOptions
        },
        results => {
          assert.isDefined(results);
          // assert that check was invoked for rule(s)
          assert.isTrue(yesPreloadRuleCheckEvaluateInvoked);
          // assert preload was invoked
          assert.isTrue(preloadOverrideInvoked);

          // assert preload data that was passed to check
          const ruleResult = results.filter(r => {
            return (r.id = 'yes-preload' && r.nodes.length > 0);
          })[0];
          const checkResult = ruleResult.nodes[0].any[0];
          assert.isDefined(checkResult.data);
          assert.property(checkResult.data, 'cssom');
          assert.deepEqual(checkResult.data.cssom, preloadData);
          // ensure cache is clear
          assert.isTrue(typeof axe._selectCache === 'undefined');
          // done
          done();
        },
        noop
      );
    });

    it.skip('should continue to run rules and return result when preload is rejected', done => {
      fixture.innerHTML = '<div id="div1"></div><div id="div2"></div>';

      const preloadOverrideInvoked = false;
      const preloadNeededCheckInvoked = false;
      const rejectionMsg =
        'Boom! Things went terribly wrong! (But this was intended in this test)';

      // override preload method
      axe.utils.preload = options => {
        preloadOverrideInvoked = true;
        return Promise.reject(rejectionMsg);
      };

      audit = new Audit();
      // add a rule and check that does not need preload
      audit.addRule({
        id: 'no-preload',
        selector: 'div#div1',
        preload: false
      });
      // add a rule which needs preload
      audit.addRule({
        id: 'yes-preload',
        selector: 'div#div2',
        preload: true,
        any: ['yes-preload-check']
      });
      audit.addCheck({
        id: 'yes-preload-check',
        evaluate: function (node, options, vNode, context) {
          preloadNeededCheckInvoked = true;
          this.data(context);
          return true;
        }
      });

      const preloadOptions = {
        preload: {
          assets: ['cssom']
        }
      };
      audit.run(
        { include: [axe.utils.getFlattenedTree(fixture)[0]] },
        {
          preload: preloadOptions
        },
        results => {
          assert.isDefined(results);
          // assert preload was invoked
          assert.isTrue(preloadOverrideInvoked);

          // assert that both rules ran, although preload failed
          assert.lengthOf(results, 2);

          // assert that because preload failed
          // cssom was not populated on context of repective check
          assert.isTrue(preloadNeededCheckInvoked);
          const ruleResult = results.filter(r => {
            return (r.id = 'yes-preload' && r.nodes.length > 0);
          })[0];
          const checkResult = ruleResult.nodes[0].any[0];
          assert.isDefined(checkResult.data);
          assert.notProperty(checkResult.data, 'cssom');
          // done
          done();
        },
        noop
      );
    });

    it('should continue to run rules and return result when axios time(s)out and rejects preload', done => {
      fixture.innerHTML = '<div id="div1"></div><div id="div2"></div>';

      // there is no stubbing here,
      // the actual axios call is invoked, and timedout immediately as timeout is set to 0.1

      let preloadNeededCheckInvoked = false;
      audit = new Audit();
      // add a rule and check that does not need preload
      audit.addRule({
        id: 'no-preload',
        selector: 'div#div1',
        preload: false
      });
      // add a rule which needs preload
      audit.addRule({
        id: 'yes-preload',
        selector: 'div#div2',
        preload: true,
        any: ['yes-preload-check']
      });
      audit.addCheck({
        id: 'yes-preload-check',
        evaluate: function (node, options, vNode, context) {
          preloadNeededCheckInvoked = true;
          this.data(context);
          return true;
        }
      });
      axe.setup();

      const preloadOptions = {
        preload: {
          assets: ['cssom'],
          timeout: 0.1
        }
      };
      audit.run(
        { include: [axe.utils.getFlattenedTree(fixture)[0]] },
        {
          preload: preloadOptions
        },
        results => {
          assert.isDefined(results);
          // assert that both rules ran, although preload failed
          assert.lengthOf(results, 2);

          // assert that because preload failed
          // cssom was not populated on context of repective check
          assert.isTrue(preloadNeededCheckInvoked);
          const ruleResult = results.filter(r => {
            return (r.id = 'yes-preload' && r.nodes.length > 0);
          })[0];
          const checkResult = ruleResult.nodes[0].any[0];
          assert.isDefined(checkResult.data);
          assert.notProperty(checkResult.data, 'cssom');
          // done
          done();
        },
        noop
      );
    });

    it.skip('should assign an empty array to axe._selectCache', done => {
      const saved = axe.utils.ruleShouldRun;
      axe.utils.ruleShouldRun = () => {
        assert.equal(axe._selectCache.length, 0);
        return false;
      };
      audit.run(
        { include: [axe.utils.getFlattenedTree()[0]] },
        {},
        () => {
          axe.utils.ruleShouldRun = saved;
          done();
        },
        isNotCalled
      );
    });

    it('should clear axe._selectCache', done => {
      audit.run(
        { include: [axe.utils.getFlattenedTree()[0]] },
        {
          rules: {}
        },
        () => {
          assert.isTrue(typeof axe._selectCache === 'undefined');
          done();
        },
        isNotCalled
      );
    });

    it('should not run rules disabled by the configuration', done => {
      audit = new Audit();
      const success = true;
      audit.rules.push(
        new Rule({
          id: 'positive1',
          selector: '*',
          enabled: false,
          any: [
            {
              id: 'positive1-check1',
              evaluate: () => {
                success = false;
              }
            }
          ]
        })
      );
      audit.run(
        { include: [axe.utils.getFlattenedTree()[0]] },
        {},
        () => {
          assert.ok(success);
          done();
        },
        isNotCalled
      );
    });

    it("should call the rule's run function", done => {
      const targetRule = mockRules[mockRules.length - 1];
      const rule = axe.utils.findBy(audit.rules, 'id', targetRule.id);
      let called = false;
      let orig;

      fixture.innerHTML = '<a href="#">link</a>';
      orig = rule.run;
      rule.run = (node, options, callback) => {
        called = true;
        callback({});
      };
      audit.run(
        { include: [axe.utils.getFlattenedTree()[0]] },
        {},
        () => {
          assert.isTrue(called);
          rule.run = orig;
          done();
        },
        isNotCalled
      );
    });

    it('should pass the option to the run function', done => {
      const targetRule = mockRules[mockRules.length - 1];
      const rule = axe.utils.findBy(audit.rules, 'id', targetRule.id);
      let passed = false;
      let orig;
      let options;

      fixture.innerHTML = '<a href="#">link</a>';
      orig = rule.run;
      rule.run = (node, o, callback) => {
        assert.deepEqual(o, options);
        passed = true;
        callback({});
      };
      options = { rules: {} };
      (options.rules[targetRule.id] = {}).data = 'monkeys';
      audit.run(
        { include: [axe.utils.getFlattenedTree()[0]] },
        options,
        () => {
          assert.ok(passed);
          rule.run = orig;
          done();
        },
        isNotCalled
      );
    });

    it('should skip pageLevel rules if context is not set to entire page', () => {
      audit = new Audit();

      audit.rules.push(
        new Rule({
          pageLevel: true,
          enabled: true,
          evaluate: () => {
            assert.ok(false, 'Should not run');
          }
        })
      );

      audit.run(
        {
          include: [axe.utils.getFlattenedTree(document.body)[0]],
          page: false
        },
        {},
        results => {
          assert.deepEqual(results, []);
        },
        isNotCalled
      );
    });

    it('should not halt if errors occur', done => {
      axe._audit = audit;
      audit.addRule({
        id: 'throw1',
        selector: '*',
        any: [
          {
            id: 'throw1-check1'
          }
        ]
      });
      audit.addCheck({
        id: 'throw1-check1',
        evaluate: () => {
          throw new Error('Launch the super sheep!');
        }
      });
      audit.run(
        { include: [axe.utils.getFlattenedTree(fixture)[0]] },
        {
          runOnly: {
            type: 'rule',
            values: ['throw1', 'positive1']
          }
        },
        () => {
          done();
        },
        isNotCalled
      );
    });

    it('should run axe.utils.normalizeRunOptions to ensure valid input', () => {
      fixture.innerHTML = html`
        <input type="text" aria-label="monkeys" />
        <div id="monkeys">bananas</div>
        <input aria-labelledby="monkeys" type="text" />
        <blink>FAIL ME</blink>
      `;
      assert.throws(() => {
        audit.run(
          { include: [axe.utils.getFlattenedTree(fixture)[0]] },
          { runOnly: { type: 'rule', values: ['foo'] } },
          noop,
          isNotCalled
        );
      }, 'unknown rule `foo` in options.runOnly');
    });

    it('propagates DqElement options', async () => {
      fixtureSetup('<input id="input">');
      const results = await new Promise((resolve, reject) => {
        audit.run(
          { include: [axe.utils.getFlattenedTree(fixture)[0]] },
          { elementRef: true, absolutePaths: true },
          resolve,
          reject
        );
      });
      const { node } = results[0].nodes[0];
      assert.equal(node.element, fixture.firstChild);
      assert.equal(node.selector, 'html > body > #fixture > #input');
    });

    describe('when an error occurs', () => {
      let err;
      beforeEach(() => {
        err = new Error('Launch the super sheep!');
        audit.addRule({
          id: 'throw1',
          selector: '#fixture',
          any: [
            {
              id: 'throw1-check1'
            }
          ]
        });
        audit.addCheck({
          id: 'throw1-check1',
          evaluate: () => {
            throw err;
          }
        });
        axe.setup();
      });

      it('catches errors and resolves them as a cantTell result', done => {
        audit.run(
          { include: [axe._tree[0]] },
          { runOnly: { type: 'rule', values: ['throw1'] } },
          captureError(results => {
            assert.lengthOf(results, 1);
            assertErrorResults(results[0], err, '#fixture');
            done();
          }, done),
          isNotCalled
        );
      });

      it('should halt if an error occurs when debug is set', done => {
        const context = { include: [axe.utils.getFlattenedTree(fixture)[0]] };
        const options = {
          debug: true,
          runOnly: { type: 'rule', values: ['throw1'] }
        };
        audit.run(
          context,
          options,
          noop,
          captureError(reject => {
            assert.include(reject.message, err.message);
            done();
          }, done)
        );
      });
    });

    describe('elementInternals', () => {
      it('runs external getElementInternals', done => {
        const stub = sinon.stub().returns(Promise.resolve([]));
        externalAPIs({
          getElementInternals: stub
        });

        audit.run(
          { include: [axe.utils.getFlattenedTree()[0]] },
          {},
          results => {
            assert.isTrue(stub.called);
            done();
          },
          isNotCalled
        );
      });

      it('runs getElementInternals before any rules', done => {
        fixture.innerHTML = '<div id="div1"></div><div id="div2"></div>';

        let elementInternalsStartTime;
        let ruleStartTime;

        externalAPIs({
          getElementInternals: () => {
            elementInternalsStartTime = performance.now();
            return new Promise(res => {
              setTimeout(() => res([]), 100);
            });
          }
        });

        audit = new Audit();
        audit.addRule({
          id: 'rule-start',
          selector: '*',
          any: ['check-start']
        });
        audit.addCheck({
          id: 'check-start',
          evaluate: function (node, options, vNode, context) {
            ruleStartTime = performance.now();
            return true;
          }
        });

        audit.run(
          { include: [axe.utils.getFlattenedTree()[0]] },
          {},
          results => {
            assert.isNumber(elementInternalsStartTime);
            assert.isNumber(ruleStartTime);

            assert.isTrue(
              elementInternalsStartTime < ruleStartTime,
              `elementInternals (${elementInternalsStartTime}ms) started after rules (${ruleStartTime}ms)`
            );
            done();
          },
          isNotCalled
        );
      });

      it('rejects if getElementInternals timeout occurs', done => {
        const stub = sinon.stub().returns(Promise.resolve([]));
        externalAPIs({
          elementInternalsTimeout: 200,
          getElementInternals() {
            return new Promise(res => {
              setTimeout(() => res([]), 500);
            });
          }
        });

        audit.run(
          { include: [axe.utils.getFlattenedTree()[0]] },
          {},
          isNotCalled,
          err => {
            assert.isTrue(err.message.includes('Timeout'));
            assert.isTrue(err.message.includes('elementInternals'));
            done();
          }
        );
      });
    });
  });

  describe('Audit#after', () => {
    it('should run Rule#after on any rule whose result is passed in', () => {
      /*eslint no-unused-vars:0*/
      audit = new Audit();
      let success = false;
      const options = { runOnly: 'hehe' };
      const results = [
        {
          id: 'hehe',
          monkeys: 'bananas'
        }
      ];
      audit.rules.push(
        new Rule({
          id: 'hehe',
          pageLevel: false,
          enabled: false
        })
      );

      audit.rules[0].after = (res, opts) => {
        assert.equal(res, results[0]);
        assert.deepEqual(opts, options);
        success = true;
      };

      audit.after(results, options);
      assert.isTrue(success);
    });

    it('does not run Rule#after if the result has an error', () => {
      audit = new Audit();
      const results = [{ id: 'throw1', error: new Error('La la la!') }];
      let success = true;
      audit.rules.push(new Rule({ id: 'throw1' }));
      audit.rules[0].after = () => (success = false);
      audit.after(results, {});
      assert.lengthOf(results, 1);
      assert.equal(results[0].error.message, 'La la la!');
      assert.isTrue(success, 'Rule#after should not be called');
    });

    it('catches errors and passes them as a cantTell result', () => {
      audit = new Audit();
      const err = new SyntaxError('La la la!');
      const results = [
        {
          id: 'throw1',
          nodes: [
            {
              id: 'throw1-check1-after',
              node: new axe.utils.DqElement(fixture),
              any: [{ id: 'throw1-check1-after', result: false }],
              all: [],
              none: []
            }
          ]
        }
      ];
      audit.addRule({
        id: 'throw1',
        selector: '#fixture',
        any: [{ id: 'throw1-check1-after' }]
      });
      audit.addCheck({
        id: 'throw1-check1-after',
        after: () => {
          throw err;
        }
      });
      axe.setup();
      const result = audit.after(results, {});
      assert.lengthOf(result, 1);
      assertErrorResults(result[0], err, '#fixture');
    });

    it('keeps up to 10 other nodes as related nodes of the error', () => {
      audit = new Audit();
      const nodes = Array.from({ length: 15 }, () => {
        const node = new axe.utils.DqElement(document.createElement('i'));
        return { node, any: [{ id: 'throw1-after' }], all: [], none: [] };
      });
      audit.addRule({ id: 'throw1', any: ['throw1-after'] });
      audit.addCheck({
        id: 'throw1-after',
        after: () => {
          throw new Error('La la la!');
        }
      });
      const [result] = audit.after([{ id: 'throw1', nodes }], {});

      assert.lengthOf(result.nodes, 1);
      assert.equal(result.nodes[0].node, nodes[0].node);
      assert.deepEqual(
        result.nodes[0].none[0].relatedNodes,
        nodes.slice(1, 11).map(({ node }) => node)
      );
    });

    it('throws errors when debug is set', () => {
      audit = new Audit();
      const err = new SyntaxError('La la la!');
      const options = { debug: true };
      const results = [
        {
          id: 'throw1',
          nodes: [
            {
              id: 'throw1-check1-after',
              node: new axe.utils.DqElement(fixture),
              any: [{ id: 'throw1-check1-after', result: false }],
              all: [],
              none: []
            }
          ]
        }
      ];
      audit.addRule({
        id: 'throw1',
        selector: '#fixture',
        any: [{ id: 'throw1-check1-after' }]
      });
      audit.addCheck({
        id: 'throw1-check1-after',
        after: () => {
          throw err;
        }
      });
      axe.setup();
      try {
        audit.after(results, options);
        assert.fail('Should have thrown');
      } catch (actual) {
        assertEqualRuleError(actual, err);
      }
    });
  });
});

describe('Audit#run preload for no-autoplay-audio', () => {
  const fixture = document.getElementById('fixture');
  const src = '/test/assets/moon-speech.mp3';
  const runOnly = ['no-autoplay-audio'];
  const cssRule = { id: 'reads-css', selector: '#fixture', preload: true };
  let createDocument;

  async function addAudio(attributes) {
    const audio = document.createElement('audio');
    for (const [name, value] of Object.entries({ src, ...attributes })) {
      audio.setAttribute(name, value);
    }
    const ready = new Promise(resolve =>
      audio.addEventListener('loadedmetadata', resolve, { once: true })
    );
    fixture.append(audio);
    await ready;
    return audio;
  }

  async function runAudio(options) {
    const results = await axe.run(fixture, { runOnly, ...options });
    return ['passes', 'violations', 'incomplete'].filter(type =>
      results[type].some(({ id }) => id === 'no-autoplay-audio')
    );
  }

  beforeEach(() => {
    createDocument = sinon.spy(document.implementation, 'createHTMLDocument');
  });

  afterEach(() => {
    createDocument.restore();
    axe.reset();
    fixture.replaceChildren();
  });

  it('should not read the CSS for media that loops', async () => {
    await addAudio({ autoplay: '', loop: '' });
    assert.deepEqual(await runAudio(), ['incomplete']);
    sinon.assert.notCalled(createDocument);
  });

  it('should not read the CSS for media with controls', async () => {
    await addAudio({ autoplay: '', controls: '' });
    assert.deepEqual(await runAudio(), ['passes']);
    sinon.assert.notCalled(createDocument);
  });

  it('should not read the CSS for media that has ended', async () => {
    const audio = await addAudio({ autoplay: '' });
    Object.defineProperties(audio, {
      currentTime: { value: audio.duration },
      ended: { value: true }
    });
    assert.deepEqual(await runAudio(), ['passes']);
    sinon.assert.notCalled(createDocument);
  });

  it('should read the CSS for media whose result depends on the time', async () => {
    await addAudio({ autoplay: '', loop: '' });
    await addAudio({ autoplay: '' });
    assert.deepEqual(await runAudio(), ['incomplete']);
    sinon.assert.calledOnce(createDocument);
  });

  it('should read the CSS for media with controls and no known duration', async () => {
    const audio = await addAudio({ autoplay: '', controls: '' });
    Object.defineProperty(audio, 'duration', { value: NaN });
    assert.deepEqual(await runAudio(), ['incomplete']);
    sinon.assert.calledOnce(createDocument);
  });

  it('should read the CSS for media without a current source', async () => {
    const audio = await addAudio({ autoplay: '', loop: '' });
    Object.defineProperty(audio, 'currentSrc', { value: '' });
    assert.deepEqual(await runAudio(), []);
    sinon.assert.calledOnce(createDocument);
  });

  it('should read the CSS when the options ask for it', async () => {
    await addAudio({ autoplay: '', loop: '' });
    await runAudio({ preload: { assets: ['cssom'] } });
    sinon.assert.calledOnce(createDocument);
  });

  it('should read the CSS when css-orientation-lock runs', async () => {
    await addAudio({ autoplay: '', loop: '' });
    await axe.run({ runOnly: [...runOnly, 'css-orientation-lock'] });
    sinon.assert.calledOnce(createDocument);
  });

  it('should pass the CSS to a custom rule', async () => {
    await addAudio({ autoplay: '', loop: '' });
    const evaluate = sinon.stub().returns(true);
    axe.configure({
      rules: [{ ...cssRule, any: ['css-check'] }],
      checks: [{ id: 'css-check', evaluate }]
    });
    await runAudio({ runOnly: [...runOnly, 'reads-css'] });
    assert.isArray(evaluate.firstCall.args[3].cssom);
  });

  it('should pass the CSS to a custom check of the rule', async () => {
    await addAudio({ autoplay: '', loop: '' });
    const evaluate = sinon.stub().returns(true);
    axe.configure({ checks: [{ id: 'no-autoplay-audio', evaluate }] });
    await runAudio();
    assert.isArray(evaluate.firstCall.args[3].cssom);
  });

  it('should skip preload for muted or paused media with built-in matches', async () => {
    fixture.innerHTML = `
      <audio autoplay muted></audio>
      <video autoplay paused></video>
    `;
    assert.deepEqual(await runAudio(), []);
    sinon.assert.notCalled(createDocument);
  });

  it('should let custom matches opt in muted audio and paused video', async () => {
    fixture.innerHTML = `
      <audio autoplay muted loop controls></audio>
      <video autoplay paused loop controls></video>
    `;
    axe.configure({
      rules: [{ id: 'no-autoplay-audio', matches: () => true }]
    });
    const results = await axe.run(fixture, { runOnly });
    assert.deepEqual(
      results.passes.flatMap(rule => rule.nodes.map(node => node.target)),
      [['audio'], ['video']]
    );
  });

  it('should pass the CSS to custom matches of the rule', async () => {
    await addAudio({ autoplay: '', loop: '' });
    const matches = sinon.stub().returns(true);
    axe.configure({ rules: [{ id: 'no-autoplay-audio', matches }] });
    await runAudio();
    assert.isArray(matches.lastCall.args[2].cssom);
  });
});
