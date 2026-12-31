describe('frames without results', () => {
  const fixture = document.querySelector('#fixture');
  const axeScript = '<script src="/axe.js"><\/script>';
  const failingAxe = `${axeScript}<script>
    axe._audit.run = () => { throw new Error('frame failed'); };
  <\/script>`;
  const runOnly = ['frame-tested', 'heading-order'];

  function loadFrame(content, doc = document, parent = fixture) {
    return new Promise(resolve => {
      const frame = doc.createElement('iframe');
      frame.srcdoc = `<!doctype html><html lang="en"><body>${content}</body></html>`;
      frame.addEventListener('load', () => resolve(frame), { once: true });
      parent.append(frame);
    });
  }

  function addHeading(level) {
    const heading = document.createElement(`h${level}`);
    heading.textContent = 'Heading';
    fixture.append(heading);
  }

  function getHeadings(results, type) {
    const rule = results[type].find(({ id }) => id === 'heading-order');
    return rule?.nodes.map(({ target }) => target.at(-1)) ?? [];
  }

  afterEach(() => {
    fixture.innerHTML = '';
  });

  it('reports a frame in which axe failed through frame-tested', async () => {
    await loadFrame(failingAxe);
    const results = await axe.run({ runOnly });

    assert.lengthOf(results.incomplete, 1);
    const [result] = results.incomplete;
    assert.equal(result.id, 'frame-tested');
    assert.include(result.error.message, 'frame failed');
    assert.lengthOf(result.nodes, 1);
    assert.deepEqual(result.nodes[0].target, ['iframe']);
    assert.include(result.nodes[0].all[0].data.message, 'frame failed');
    assert.equal(
      result.nodes[0].all[0].message,
      'The iframe still has to be tested with axe-core'
    );
  });

  it('keeps the results of the other frames', async () => {
    await loadFrame(failingAxe);
    await loadFrame(`<h2>tested</h2>${axeScript}`);
    const results = await axe.run({ runOnly });

    assert.deepEqual(getHeadings(results, 'passes'), ['h2']);
    const frameTested = results.passes.find(({ id }) => id === 'frame-tested');
    assert.notProperty(frameTested, 'error');
    assert.lengthOf(frameTested.nodes, 1);
    assert.deepEqual(frameTested.nodes[0].target, ['iframe:nth-child(2)']);
    assert.lengthOf(results.incomplete[0].nodes, 1);
    assert.deepEqual(results.incomplete[0].nodes[0].target, [
      'iframe:nth-child(1)'
    ]);
  });

  it('reports a failure in a nested frame', async () => {
    const outer = await loadFrame(axeScript);
    const { contentDocument } = outer;
    await loadFrame(failingAxe, contentDocument, contentDocument.body);
    const results = await axe.run({ runOnly });

    assert.lengthOf(results.incomplete, 1);
    const [result] = results.incomplete;
    assert.include(result.error.message, 'frame failed');
    assert.lengthOf(result.nodes, 1);
    assert.deepEqual(result.nodes[0].target, ['iframe', 'iframe']);
    assert.notProperty(result.nodes[0].all[0], 'hasFrameError');
  });

  it('reports a frame that timed out', async () => {
    await loadFrame(`${axeScript}<script>
      axe._audit.run = () => {};
    <\/script>`);
    const results = await axe.run({ runOnly, frameWaitTime: 10 });

    assert.include(results.incomplete[0].error.message, 'timed out');
  });

  it('keeps the timed-out frame target when isViolation is true', async () => {
    await loadFrame('');
    const results = await axe.run({
      runOnly: ['frame-tested'],
      pingWaitTime: 0,
      frameWaitTime: 50,
      checks: { 'frame-tested': { options: { isViolation: true } } }
    });

    assert.isEmpty(results.violations);
    assert.lengthOf(results.incomplete, 1);
    const [result] = results.incomplete;
    assert.include(result.error.message, 'timed out');
    assert.lengthOf(result.nodes, 1);
    assert.deepEqual(result.nodes[0].target, ['iframe']);
    assert.include(result.nodes[0].all[0].data.message, 'timed out');
  });

  it('keeps sibling violations and passes when a frame times out', async () => {
    const missing = await loadFrame('');
    missing.id = 'missing';
    const hanging = await loadFrame(`${axeScript}<script>
      axe._audit.run = () => {};
    <\/script>`);
    hanging.id = 'hanging';
    const tested = await loadFrame(axeScript);
    tested.id = 'tested';

    const results = await axe.run({
      runOnly: ['frame-tested'],
      frameWaitTime: 500,
      checks: { 'frame-tested': { options: { isViolation: true } } }
    });

    const [result] = results.incomplete;
    assert.lengthOf(result.nodes, 1);
    assert.deepEqual(result.nodes[0].target, ['#hanging']);
    assert.include(result.error.message, 'timed out');
    assert.deepEqual(result.nodes[0].all[0].data, result.error);
    for (const [group, target] of [
      ['violations', '#missing'],
      ['passes', '#tested']
    ]) {
      assert.lengthOf(results[group], 1);
      const [sibling] = results[group];
      assert.notProperty(sibling, 'error');
      assert.lengthOf(sibling.nodes, 1);
      assert.deepEqual(sibling.nodes[0].target, [target]);
    }
  });

  it('sets no error for a frame without axe', async () => {
    await loadFrame('');
    const results = await axe.run({ runOnly });

    assert.equal(results.incomplete[0].id, 'frame-tested');
    assert.notProperty(results.incomplete[0], 'error');
  });

  it('keeps custom frame-tested data on the violation', async () => {
    await loadFrame('');
    axe.configure({
      checks: [
        {
          id: 'frame-tested',
          evaluate() {
            this.data({ note: 'unchecked' });
            return false;
          }
        }
      ]
    });
    try {
      const results = await axe.run({
        runOnly: ['frame-tested'],
        iframes: false
      });

      assert.isEmpty(results.incomplete);
      assert.lengthOf(results.violations, 1);
      const [result] = results.violations;
      assert.notProperty(result, 'error');
      assert.deepEqual(result.nodes[0].all[0].data, { note: 'unchecked' });
    } finally {
      axe.reset();
    }
  });

  it('rejects when frame-tested does not run', async () => {
    await loadFrame(failingAxe);
    let error;
    try {
      await axe.run({ runOnly: ['heading-order', 'image-alt'] });
    } catch (e) {
      error = e;
    }
    assert.include(error?.message, 'frame failed');
  });

  it('rejects when debug is set', async () => {
    await loadFrame(failingAxe);
    let error;
    try {
      await axe.run({ runOnly, debug: true });
    } catch (e) {
      error = e;
    }
    assert.include(error?.message, 'frame failed');
  });

  describe('heading-order', () => {
    it('passes the heading after a frame that failed', async () => {
      addHeading(1);
      await loadFrame(failingAxe);
      addHeading(3);
      addHeading(5);
      const results = await axe.run({ runOnly });

      assert.deepEqual(getHeadings(results, 'passes'), ['h1', 'h3']);
      assert.deepEqual(getHeadings(results, 'violations'), ['h5']);
    });

    it('passes the heading after a frame without axe', async () => {
      addHeading(1);
      await loadFrame('<h2>Heading</h2>');
      addHeading(3);
      const results = await axe.run({ runOnly });

      assert.deepEqual(getHeadings(results, 'passes'), ['h1', 'h3']);
    });

    it('passes the heading after a frame that is skipped with iframes: false', async () => {
      addHeading(1);
      await loadFrame(`<h2>Heading</h2>${axeScript}`);
      addHeading(3);
      addHeading(5);
      const options = { runOnly, iframes: false };
      const partialResult = await axe.runPartial(options);
      for (const results of [
        await axe.run(options),
        await axe.finishRun([partialResult], options)
      ]) {
        assert.deepEqual(getHeadings(results, 'passes'), ['h1', 'h3']);
        assert.deepEqual(getHeadings(results, 'violations'), ['h5']);
      }
    });

    it('passes the heading after a frame without axe when debug is set', async () => {
      addHeading(1);
      await loadFrame('<h2>Heading</h2>');
      addHeading(3);
      const results = await axe.run({ runOnly, debug: true });

      assert.deepEqual(getHeadings(results, 'passes'), ['h1', 'h3']);
    });

    it('fails a skipped level after a tested frame without headings', async () => {
      addHeading(1);
      await loadFrame(axeScript);
      addHeading(3);
      const results = await axe.run({ runOnly });

      assert.deepEqual(getHeadings(results, 'violations'), ['h3']);
    });

    it('passes the heading after a frame without partial results', async () => {
      addHeading(1);
      await loadFrame('<h2>Heading</h2>');
      addHeading(3);
      const partialResult = await axe.runPartial({ runOnly });
      const results = await axe.finishRun([partialResult, null], { runOnly });

      assert.deepEqual(getHeadings(results, 'passes'), ['h1', 'h3']);
    });
  });
});
