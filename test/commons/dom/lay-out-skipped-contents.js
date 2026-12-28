describe('dom.lay-out-skipped-contents', () => {
  const { html, fixtureSetup } = axe.testUtils;
  const fixture = document.querySelector('#fixture');
  const { getBoundingClientRect } = Range.prototype;
  const supported = CSS.supports('content-visibility: auto');
  const rowStyle = 'content-visibility: auto; contain-intrinsic-size: 30px';
  let laidOut;

  const getRow = (id, style = '') =>
    html`<div class="row" style="${rowStyle}; ${style}">
      <a id="${id}" href="#">${id}</a>
    </div>`;
  const spacer = '<div style="height: 9999px"></div>';

  const run = (context = fixture) =>
    axe.run(context, { runOnly: 'color-contrast' });

  before(function () {
    if (!supported) {
      this.skip();
    }
  });

  beforeEach(() => {
    laidOut = [];
    Range.prototype.getBoundingClientRect = function () {
      const { startContainer, startOffset } = this;
      laidOut.push(startContainer.childNodes[startOffset]);
      return getBoundingClientRect.call(this);
    };
  });

  afterEach(() => {
    Range.prototype.getBoundingClientRect = getBoundingClientRect;
    delete document.createRange;
  });

  it('should lay out all rows at once', async () => {
    fixtureSetup(
      `${spacer}<section id="list">${getRow('a')}${getRow('b')}${getRow('c')}</section>`
    );
    await run();
    assert.deepEqual(laidOut, [document.querySelector('#list')]);
  });

  it('should lay out rows with their own wrapper at once', async () => {
    fixtureSetup(
      `${spacer}<section id="list">${['a', 'b', 'c', 'd'].map(id => `<div>${getRow(id)}</div>`).join('')}</section>`
    );
    await run();
    assert.deepEqual(laidOut, [document.querySelector('#list')]);
  });

  it('should lay out the rows in a shadow tree', async () => {
    fixtureSetup(`${spacer}<div id="host"></div>`);
    const root = document.querySelector('#host').attachShadow({ mode: 'open' });
    root.innerHTML = `<section>${getRow('a')}${getRow('b')}${getRow('c')}</section>`;
    axe.testUtils.flatTreeSetup(fixture);
    await run();
    assert.deepEqual(laidOut, [root.firstElementChild]);
  });

  it('should leave a single row alone', async () => {
    fixtureSetup(spacer + getRow('a'));
    await run();
    assert.lengthOf(laidOut, 0);
  });

  it('should do nothing on a page without content-visibility', async () => {
    fixtureSetup('<p>One</p><p>Two</p>');
    await run();
    assert.lengthOf(laidOut, 0);
  });

  it('should do nothing when no rule asks for a position', async () => {
    fixtureSetup(spacer + getRow('a') + getRow('b') + getRow('c'));
    await axe.run('#c', { runOnly: 'link-name' });
    assert.lengthOf(laidOut, 0);
  });

  it('should do nothing outside a run', () => {
    fixtureSetup(spacer + getRow('a') + getRow('b'));
    const { isVisibleOnScreen } = axe.commons.dom;
    assert.isTrue(isVisibleOnScreen(document.querySelector('#a')));
    assert.isTrue(isVisibleOnScreen(document.querySelector('#b')));
    assert.lengthOf(laidOut, 0);
  });

  for (const [name, content] of [
    [
      'a skipped scroll region',
      `<div style="${rowStyle}; overflow-y: auto; height: 20px"><p style="height: 90px">Text</p></div>`
    ],
    [
      'content-visibility: hidden',
      '<div style="content-visibility: hidden">Text</div>'
    ],
    [
      'columns',
      `<div style="${rowStyle}"><div style="columns: 2">Text</div></div>`
    ],
    [
      'an image in a positioned element',
      `<div style="${rowStyle}"><p style="position: absolute">Text <img src="data:," alt="x"></p></div>`
    ],
    [
      'a positioned image',
      `<div style="${rowStyle}"><img src="data:," alt="x" style="position: fixed"></div>`
    ],
    [
      'an object',
      `<div style="${rowStyle}"><object data="data:,">Text</object></div>`
    ],
    ['a row in a row', `<div style="${rowStyle}">${getRow('c')}</div>`]
  ]) {
    it(`should leave a list with ${name} alone`, async () => {
      fixtureSetup(spacer + getRow('a') + getRow('b') + content);
      await run();
      assert.lengthOf(laidOut, 0);
    });
  }

  it('should lay out rows with images in the normal flow', async () => {
    const image = '<img src="data:," alt="x">';
    fixtureSetup(
      `${spacer}<section id="list">${getRow('a')}${getRow('b')}<div style="${rowStyle}">${image}</div></section>`
    );
    await run();
    assert.deepEqual(laidOut, [document.querySelector('#list')]);
  });

  it('should ignore a scroll region in hidden content', async () => {
    fixtureSetup(
      `${spacer}<section id="list">${getRow('a')}${getRow('b')}<div hidden>${getRow('c', 'overflow: auto')}</div></section>`
    );
    await run();
    assert.deepEqual(laidOut, [document.querySelector('#list')]);
  });

  it('should give the same result when the page replaced createRange', async () => {
    fixtureSetup(spacer + getRow('a') + getRow('b') + getRow('c'));
    const getTargets = async () => {
      const results = await axe.run(fixture, { runOnly: 'target-size' });
      return ['passes', 'violations', 'incomplete'].map(type =>
        results[type].flatMap(({ nodes }) => nodes.map(({ target }) => target))
      );
    };
    const expected = await getTargets();
    const createRange = sinon.stub().throws(new Error('replaced'));
    document.createRange = createRange;
    assert.lengthOf(expected.flat(), 3);
    assert.deepEqual(await getTargets(), expected);
    assert.isTrue(createRange.called);
  });

  it('should survive a form with controls named like DOM properties', async () => {
    const form = id =>
      `<form style="${rowStyle}"><input name="contains" aria-label="x"><input name="parentNode" aria-label="y"><a id="${id}" href="#">Link</a></form>`;
    fixtureSetup(
      `${spacer}<section id="list">${form('a')}${form('b')}${form('c')}</section>`
    );
    const { passes } = await run();
    assert.deepEqual(laidOut, [document.querySelector('#list')]);
    assert.lengthOf(passes, 1);
  });
});
