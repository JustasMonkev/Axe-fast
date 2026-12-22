describe('form controls named after DOM properties', () => {
  const fixture = document.querySelector('#fixture');
  const runOnly = [
    'aria-roles',
    'button-name',
    'color-contrast',
    'heading-order',
    'label',
    'region'
  ];

  async function getResults(name) {
    fixture.innerHTML = `
      <div style="overflow: auto; height: 80px">
        <form id="form" role="form" aria-label="form">
          <input name="${name}" aria-label="input">
          <p style="color: #bbb; background: #fff">Text</p>
          <input id="unnamed">
          <button></button>
          <h2>Heading</h2>
        </form>
      </div>`;
    const results = await axe.run(fixture, { runOnly, ancestry: true });
    return ['violations', 'incomplete', 'passes'].map(type =>
      results[type].map(({ id, error, nodes }) => ({
        id,
        error,
        ancestries: nodes.map(({ ancestry }) => ancestry)
      }))
    );
  }

  afterEach(() => {
    fixture.innerHTML = '';
  });

  [
    'assignedSlot',
    'childNodes',
    'children',
    'getAttribute',
    'getBoundingClientRect',
    'getClientRects',
    'getRootNode',
    'hasAttribute',
    'hasAttributes',
    'nodeName',
    'nodeType',
    'parentElement',
    'parentNode'
  ].forEach(name => {
    it(`does not change the results for name="${name}"`, async () => {
      const expected = await getResults('zzz');
      assert.isNotEmpty(expected[0]);
      assert.deepEqual(await getResults(name), expected);
    });
  });
});
