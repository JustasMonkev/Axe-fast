describe('axe.runPartial', () => {
  const html = axe.testUtils.html;
  const fixture = document.getElementById('fixture');
  const DqElement = axe.utils.DqElement;
  const dqElementKeys = Object.keys(new DqElement(null).toJSON());

  afterEach(() => {
    fixture.innerHTML = '';
  });

  it('Uses axe._tree if it already exists', done => {
    axe._tree = [axe.setup(fixture)];
    fixture.innerHTML = '<img>';
    axe
      .runPartial(document, { runOnly: 'image-alt' })
      .then(partialResult => {
        const result = partialResult.results[0];
        // 0, because <img> was added after the tree was constructed
        assert.lengthOf(result.nodes, 0);
        done();
      })
      .catch(done);
  });

  describe('selectors when reusing the tree from axe.setup', () => {
    async function getFirstSelector() {
      const { results } = await axe.runPartial(fixture, {
        runOnly: 'button-name'
      });
      return results[0].nodes[0].node.selector;
    }

    it('does not read a removed attribute by its old index', async () => {
      fixture.innerHTML = '<button data-x="a"></button>';
      axe.setup();
      fixture.firstChild.removeAttribute('data-x');
      assert.deepEqual(await getFirstSelector(), ['button']);
    });

    it('uses an id added after setup', async () => {
      fixture.innerHTML = '<button></button>';
      axe.setup();
      fixture.firstChild.id = 'added';
      assert.deepEqual(await getFirstSelector(), ['#added']);
    });

    it('uses the current position of a reordered button', async () => {
      fixture.innerHTML = '<button></button><button>OK</button>';
      axe.setup();
      fixture.prepend(fixture.lastChild);
      assert.deepEqual(await getFirstSelector(), ['button:nth-child(2)']);
    });
  });

  it('cleans up after resolving', done => {
    axe
      .runPartial(document, { runOnly: 'image-alt' })
      .then(() => {
        assert.isUndefined(axe._tree);
        assert.isUndefined(axe._selectorData);
        assert.isFalse(axe._running);
        done();
      })
      .catch(done);
  });

  it('normalizes the options argument', done => {
    axe
      .runPartial(/* no context */ { runOnly: 'image-alt' })
      .then(partialResult => {
        assert.lengthOf(partialResult.results, 1);
        assert.equal(partialResult.results[0].id, 'image-alt');
        done();
      })
      .catch(done);
  });

  it('does not mutate the options object', done => {
    const options = {};
    axe
      .runPartial(options)
      .then(() => {
        assert.deepEqual(options, {});
        done();
      })
      .catch(done);
  });

  it('ignores { elementRef: true } option', async () => {
    const options = { elementRef: true };
    const result = await axe.runPartial(options);
    for (const nodeResult of result.results[0].nodes) {
      assert.isUndefined(nodeResult.node.element);
    }
  });

  describe('caches of a run', () => {
    const isRunning = () => axe._cache.get('isRunning');
    let toSpec;
    const onCheck = callback => {
      const check = axe._audit.checks['has-alt'];
      const { evaluate } = check;
      sinon.stub(check, 'evaluate').callsFake(function (...args) {
        callback();
        return evaluate.apply(this, args);
      });
    };

    beforeEach(() => {
      toSpec = sinon.stub(axe.utils.nodeSerializer, 'dqElmToSpec');
    });

    afterEach(() => {
      toSpec.restore();
      axe._audit.checks['has-alt'].evaluate.restore?.();
      axe.teardown();
    });

    it('are used only until the page can change', async () => {
      fixture.innerHTML = '<img><iframe></iframe>';
      const states = [];
      onCheck(() => states.push(isRunning()));
      toSpec.callsFake(() => states.push(isRunning()));
      await axe.runPartial('#fixture', { runOnly: 'image-alt' });
      assert.deepEqual(states, [true, false, false]);
      assert.isUndefined(isRunning());
    });

    it('do not keep paths from before a change of the page', async () => {
      toSpec.callThrough();
      fixture.innerHTML = '<p></p><p></p><h1>One</h1><h2>Two</h2>';
      const nodes = [...fixture.querySelectorAll('h1, h2')];
      const run = axe.runPartial('#fixture', { runOnly: 'heading-order' });
      setTimeout(() => {
        fixture.querySelector('p').remove();
        fixture.querySelector('h1').before(document.createElement('h2'));
      });
      const { results } = await run;
      assert.deepEqual(
        results[0].nodes.map(({ node }) => [node.xpath[0], node.ancestry[0]]),
        nodes.map(node => [
          axe.utils.getXpath(node),
          axe.utils.getAncestry(node)
        ])
      );
    });

    it('do not hide a change of the page after the rules', async () => {
      fixture.innerHTML = '<img><p>Text</p>';
      const p = fixture.querySelector('p');
      const { isOffscreen } = axe.commons.dom;
      const answers = [];
      onCheck(() => answers.push(isOffscreen(p)));
      toSpec.callsFake(() => {
        p.style = 'position: absolute; left: -9999px';
        answers.push(isOffscreen(p));
      });
      await axe.runPartial('#fixture', { runOnly: 'image-alt' });
      assert.deepEqual(answers, [false, true]);
    });

    it('do not hide a change of the page before the rules', async () => {
      fixture.innerHTML = '<img><p>Text</p>';
      const p = fixture.querySelector('p');
      const { isOffscreen } = axe.commons.dom;
      const answers = [];
      onCheck(() => answers.push(isOffscreen(p)));
      const run = axe.runPartial('#fixture', { runOnly: 'image-alt' });
      answers.push(isOffscreen(p));
      p.style = 'position: absolute; left: -9999px';
      await run;
      assert.deepEqual(answers, [false, true]);
    });

    it('are not used with a tree from before the run', async () => {
      fixture.innerHTML = '<img>';
      axe.setup();
      const states = [];
      onCheck(() => states.push(isRunning()));
      await axe.runPartial({ runOnly: 'image-alt' });
      assert.deepEqual(states, [undefined]);
      assert.isUndefined(isRunning());
    });

    it('are cleared when a rule throws', async () => {
      const run = sinon.stub(axe._audit, 'run').throws(new Error('broken'));
      try {
        await axe.runPartial();
        assert.fail('Should have rejected');
      } catch (e) {
        assert.equal(e.message, 'broken');
      } finally {
        run.restore();
      }
      assert.isUndefined(isRunning());
      assert.isFalse(axe._running);
    });

    it('are cleared when a run rejects', async () => {
      const run = sinon
        .stub(axe._audit, 'run')
        .callsFake((context, options, resolve, reject) =>
          setTimeout(() => reject(new Error('broken')))
        );
      try {
        await axe.runPartial();
        assert.fail('Should have rejected');
      } catch (e) {
        assert.equal(e.message, 'broken');
      } finally {
        run.restore();
      }
      assert.isUndefined(isRunning());
    });

    it('are cleared when a node can not be serialized', async () => {
      fixture.innerHTML = '<img>';
      toSpec.throws(new Error('broken'));
      try {
        await axe.runPartial({ runOnly: 'image-alt' });
        assert.fail('Should have rejected');
      } catch (e) {
        assert.equal(e.message, 'broken');
      }
      assert.isUndefined(isRunning());
    });

    it('are not used when the context matches nothing', () => {
      assert.throws(() => axe.runPartial('#nothing'));
      assert.isUndefined(isRunning());
    });

    it('do not keep answers for the next run', async () => {
      toSpec.callThrough();
      const getNodes = async () => {
        const { results } = await axe.runPartial('#fixture', {
          runOnly: 'button-name'
        });
        return results[0].nodes.map(({ any, node }) => ({
          named: any.some(({ result }) => result),
          xpath: node.xpath[0],
          ancestry: node.ancestry[0]
        }));
      };
      fixture.innerHTML = '<p></p><p><button></button></p>';
      const button = fixture.querySelector('button');
      const [before] = await getNodes();
      button.textContent = 'Name';
      fixture.firstChild.remove();
      const [after] = await getNodes();
      assert.isFalse(before.named);
      assert.equal(before.xpath, "//div[@id='fixture']/p[2]/button");
      assert.include(before.ancestry, 'p:nth-child(2)');
      assert.isTrue(after.named);
      assert.equal(after.xpath, "//div[@id='fixture']/p/button");
      assert.notInclude(after.ancestry, 'p:nth-child(2)');
    });

    it('do not use a size from before the run', async () => {
      toSpec.callThrough();
      fixture.innerHTML =
        '<div style="position:absolute"><p>Text</p></div><img>';
      axe.setup();
      const p = fixture.querySelector('p');
      const vNode = axe.utils.getNodeFromTree(p);
      assert.isFalse(axe.commons.dom.isOffscreen(p));
      assert.isAbove(vNode.boundingClientRect.right, 0);
      fixture.firstChild.style.left = '-9999px';
      let result;
      onCheck(() => (result = axe.commons.dom.isOffscreen(p)));
      await axe.runPartial({ runOnly: 'image-alt' });
      assert.isTrue(result);
    });
  });

  describe('result', () => {
    let partialResult;
    before(done => {
      fixture.innerHTML = '<img>';
      axe.runPartial(document, { runOnly: 'image-alt' }).then(out => {
        partialResult = out;
        done();
      });
    });

    it('returns a result with all the valid properties', () => {
      const result = partialResult.results[0];
      assert.lengthOf(partialResult.results, 1);
      assert.hasAllKeys(result, [
        'id',
        'result',
        'pageLevel',
        'impact',
        'nodes'
      ]);
      assert.equal(result.id, 'image-alt');

      const checkResult = result.nodes[0];
      assert.lengthOf(result.nodes, 1);
      assert.hasAllKeys(checkResult, ['any', 'all', 'none', 'node']);
      assert.deepEqual(checkResult.node.selector, ['img']);
    });

    it('returns check results with a serialized node', () => {
      const checkResult = partialResult.results[0].nodes[0];
      assert.lengthOf(partialResult.results[0].nodes, 1);
      assert.hasAllKeys(checkResult, ['any', 'all', 'none', 'node']);
      assert.notInstanceOf(checkResult.node, DqElement);
      assert.hasAllKeys(checkResult.node, dqElementKeys);
    });

    it('does not return DqElement objects', () => {
      for (const result of partialResult.results) {
        for (const nodeResult of result.nodes) {
          assert.notInstanceOf(nodeResult.node, DqElement);
          const checks = [
            ...nodeResult.any,
            ...nodeResult.all,
            ...nodeResult.none
          ];
          for (const check of checks) {
            for (const relatedNode of check.relatedNodes) {
              assert.notInstanceOf(relatedNode, DqElement);
            }
          }
        }
      }
    });

    it('can be serialized using JSON.stringify', () => {
      assert.doesNotThrow(() => {
        JSON.stringify(partialResult);
      });
    });
  });

  describe('frames', () => {
    let partialResult;
    before(done => {
      fixture.innerHTML = html`
        <main>
          <iframe id="foo"></iframe>
          <iframe id="bar"></iframe>
        </main>
        <iframe id="baz"></iframe>
      `;

      axe.runPartial('#fixture > main', { runOnly: 'image-alt' }).then(out => {
        partialResult = out;
        done();
      });
    });

    it('only has frames in context', () => {
      assert.lengthOf(partialResult.frames, 2);
      assert.deepEqual(partialResult.frames[0].selector, ['#foo']);
      assert.deepEqual(partialResult.frames[1].selector, ['#bar']);
    });

    it('provides serialized frame info', () => {
      partialResult.frames.forEach(frame => {
        assert.hasAllKeys(frame, dqElementKeys);
      });
    });
  });

  describe('environmentData', () => {
    it('includes environment data for the initiator', done => {
      const context = {
        include: [['#fixture']]
      };
      axe
        .runPartial(context, { runOnly: 'image-alt' })
        .then(out => {
          const keys = Object.keys(axe.utils.getEnvironmentData());
          assert.hasAllKeys(out.environmentData, keys);
          done();
        })
        .catch(done);
    });

    it('is undefined for frames', done => {
      const context = {
        include: [['#fixture']],
        initiator: false
      };
      axe
        .runPartial(context, { runOnly: 'image-alt' })
        .then(out => {
          assert.isUndefined(out.environmentData);
          done();
        })
        .catch(done);
    });
  });

  describe('guards', () => {
    const audit = axe._audit;
    afterEach(() => {
      axe._audit = audit;
      axe._running = false;
    });

    it('throws when axe._audit is undefined', () => {
      axe._audit = null;
      assert.throws(() => {
        axe.runPartial();
      });
    });

    it('throws if axe is already running', done => {
      axe.runPartial().then(() => {
        done();
      });
      assert.throws(() => {
        axe.runPartial();
      });
    });
  });
});
