describe('form controls named after DOM properties', () => {
  const fixture = document.querySelector('#fixture');
  const runOnly = [
    'aria-roles',
    'avoid-inline-spacing',
    'button-name',
    'color-contrast',
    'heading-order',
    'landmark-unique',
    'label',
    'p-as-heading',
    'region',
    'scrollable-region-focusable'
  ];

  const pages = {
    'a form': name => {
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
    },
    'a scrolling form with text, a label and styles': name => {
      fixture.innerHTML = `
        <form aria-labelledby="form-label" style="overflow: auto; height: 60px; background: #fff; line-height: 2 !important">
          Direct text
          <h2 id="form-label">Heading</h2>
          <input name="${name}" aria-label="input" tabindex="-1">
          <p style="font-weight: bold">Bold</p>
          <p style="color: #bbb; background: #fff; margin-bottom: 200px">Text</p>
          <p style="color: #bbb">Text below</p>
        </form>`;
    },
    'a form in a shadow tree': name => {
      fixture.innerHTML = '<div id="host"></div>';
      fixture.firstChild.attachShadow({ mode: 'open' }).innerHTML = `
        <form>
          Direct text
          <input name="${name}" aria-label="input">
          <blockquote><p><b>Bold</b></p><p>Text</p></blockquote>
          <p style="color: #bbb; background: #fff">Text</p>
          <input id="unnamed">
        </form>`;
    }
  };

  async function getResults(setPage, name) {
    setPage(name);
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

  Object.entries(pages).forEach(([page, setPage]) => {
    describe(`in ${page}`, () => {
      [
        'ariaLabel',
        'assignedSlot',
        'childNodes',
        'children',
        'clientHeight',
        'getAttribute',
        'getBoundingClientRect',
        'getClientRects',
        'getRootNode',
        'hasAttribute',
        'hasAttributes',
        'matches',
        'nodeName',
        'nodeType',
        'parentElement',
        'parentNode',
        'scrollHeight',
        'scrollWidth',
        'style'
      ].forEach(name => {
        it(`does not change the results for name="${name}"`, async () => {
          const expected = await getResults(setPage, 'zzz');
          assert.isNotEmpty(expected[0]);
          assert.deepEqual(await getResults(setPage, name), expected);
        });
      });
    });
  });
});
