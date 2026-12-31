describe('dropFilteredRelatedNodes', () => {
  const fixture = document.querySelector('#fixture');
  const html = axe.testUtils.html;
  const runOnly = ['duplicate-id-aria'];

  const getRelatedCounts = ({ results }) =>
    results[0].nodes.map(({ any }) => any[0].relatedNodes.length);

  const getFinalResult = async partial => {
    const { incomplete } = await axe.finishRun([partial], { runOnly });
    return incomplete[0].nodes.map(({ target, any }) => [
      target[0],
      any[0].relatedNodes.map(related => related.target[0])
    ]);
  };

  beforeEach(() => {
    fixture.innerHTML = html`
      <button aria-describedby="tip"></button>
      <div id="short"><i id="tip" class="a"></i></div>
      <div id="long">
        <i id="tip" class="b"></i>
        <i id="tip" class="c"></i>
      </div>
    `;
  });

  afterEach(() => {
    axe.reset();
  });

  it('keeps related nodes only for the first element of an id', async () => {
    const partial = await axe.runPartial(fixture, { runOnly });
    assert.deepEqual(getRelatedCounts(partial), [2, 0, 0]);
    assert.deepEqual(await getFinalResult(partial), [['.a', ['.b', '.c']]]);
  });

  it('keeps them for the first element in the tree when the context has another order', async () => {
    const include = [['#short'], ['#long']];
    const partial = await axe.runPartial({ include }, { runOnly });
    const first = partial.results[0].nodes.find(({ node }) =>
      node.source.includes('class="a"')
    );
    assert.notEqual(partial.results[0].nodes[0], first);
    assert.lengthOf(first.any[0].relatedNodes, 2);
    assert.deepEqual(await getFinalResult(partial), [['.a', ['.b', '.c']]]);
  });

  it('keeps them for each id', async () => {
    fixture.innerHTML = html`
      <button aria-describedby="one two"></button>
      <i id="one"></i><i id="two"></i><i id="one"></i><i id="two"></i>
    `;
    const partial = await axe.runPartial(fixture, { runOnly });
    assert.deepEqual(getRelatedCounts(partial), [1, 1, 0, 0]);
  });

  it('keeps them after an element that passes with the same id', async () => {
    fixture.innerHTML = '<div></div><div></div>';
    const content = '<button aria-describedby="x"></button><i id="x"></i>';
    const [first, second] = fixture.children;
    first.attachShadow({ mode: 'open' }).innerHTML = content;
    second.attachShadow({ mode: 'open' }).innerHTML =
      content + '<b id="x"></b>';
    const partial = await axe.runPartial(fixture, { runOnly });
    assert.deepEqual(getRelatedCounts(partial), [0, 1, 0]);
  });

  it('keeps them all when the check has its own after function', async () => {
    axe.configure({
      checks: [{ id: 'duplicate-id-aria', after: results => results }]
    });
    const partial = await axe.runPartial(fixture, { runOnly });
    assert.deepEqual(getRelatedCounts(partial), [2, 2, 2]);
  });

  it('keeps them when the data has no id to compare', async () => {
    const data = {};
    axe.configure({
      checks: [
        {
          id: 'duplicate-id-aria',
          evaluate(node) {
            this.data(data);
            this.relatedNodes([node]);
            return false;
          }
        }
      ]
    });
    const partial = await axe.runPartial(fixture, { runOnly });
    assert.deepEqual(getRelatedCounts(partial), [1, 1, 1]);
  });

  describe('in a frame', () => {
    const runFrame = async context => {
      const frame = document.createElement('iframe');
      frame.src = '../mock/frames/results-timeout.html';
      const loaded = new Promise(resolve => {
        frame.onload = resolve;
      });
      fixture.replaceChildren(frame);
      await loaded;
      frame.contentDocument.body.innerHTML = html`
        <button aria-describedby="x"></button>
        <i id="x"></i><i id="x"></i><i id="x"></i>
      `;
      const options = { runOnly: { type: 'rule', values: runOnly } };
      return new Promise(resolve => {
        axe.utils.respondable(
          frame.contentWindow,
          'axe.start',
          { command: 'rules', options, context },
          undefined,
          resolve
        );
      });
    };

    it('drops them from the results', async () => {
      const results = await runFrame({
        initiator: false,
        include: [],
        exclude: []
      });
      assert.deepEqual(getRelatedCounts({ results }), [2, 0, 0]);
    });

    it('accepts results that are already final', async () => {
      const [{ incomplete }] = await runFrame({});
      assert.lengthOf(incomplete, 1);
      assert.lengthOf(incomplete[0].any[0].relatedNodes, 2);
    });
  });
});
