describe('page rules behind an open modal dialog', () => {
  const html = axe.testUtils.html;
  const fixture = document.querySelector('#fixture');
  const rules = ['landmark-one-main', 'page-has-heading-one', 'bypass'];
  const frameMarkup =
    '<iframe title="Video" srcdoc="<html lang=en><title>Video</title><script src=/axe.js></script><button>Play</button></html>"></iframe>';

  async function setup(markup) {
    fixture.innerHTML = markup;
    const frame = fixture.querySelector('iframe');
    if (frame) {
      await new Promise(resolve => {
        frame.addEventListener('load', resolve, { once: true });
      });
      assert.isDefined(frame.contentWindow.axe);
    }
    fixture.querySelector('dialog')?.showModal();
  }

  function pageWithModal(content) {
    return html`
      <a href="/">Home</a>
      <main><h1>Product</h1></main>
      <dialog aria-label="Video"><button>Close</button>${content}</dialog>
    `;
  }

  function assertAllPass(results) {
    assert.deepEqual(results.violations, []);
    assert.deepEqual(results.incomplete, []);
    assert.deepEqual(results.inapplicable, []);
    assert.sameMembers(
      results.passes.map(({ id }) => id),
      rules
    );
  }

  afterEach(() => {
    document.documentElement.removeAttribute('inert');
  });

  it('does not fail a frame inside the modal', async () => {
    await setup(pageWithModal(frameMarkup));
    assertAllPass(await axe.run({ runOnly: rules }));
  });

  it('does not fail a frame inside the modal with runPartial', async () => {
    await setup(pageWithModal(frameMarkup));
    const options = { runOnly: rules };
    const partials = await Promise.all(
      axe.testUtils.runPartialRecursive(document, options)
    );
    fixture.innerHTML = '';
    assertAllPass(await axe.finishRun(partials, options));
  });

  it('tests the language and the title of the page', async () => {
    await setup(pageWithModal(''));
    const results = await axe.run({
      runOnly: ['html-has-lang', 'document-title']
    });
    assert.lengthOf(results.passes, 2);
  });

  it('does not test how the page scrolls', async () => {
    await setup(html`
      <style>
        html {
          height: 100%;
          overflow-y: scroll;
        }
      </style>
      <p style="height: 200vh"><a href="/">Home</a></p>
      <p>Text</p>
      <dialog aria-label="Wait">Saving</dialog>
    `);
    const { inapplicable } = await axe.run('html', {
      runOnly: ['scrollable-region-focusable']
    });
    assert.lengthOf(inapplicable, 1);
  });

  it('still fails when no modal is open', async () => {
    await setup(html`<a href="/">Home</a>${frameMarkup}`);
    const results = await axe.run({ runOnly: rules });
    assert.sameMembers(
      results.violations.map(({ id }) => id),
      ['landmark-one-main', 'page-has-heading-one']
    );
    assert.deepEqual(
      results.incomplete.map(({ id }) => id),
      ['bypass']
    );
  });

  it('skips an inert page', async () => {
    await setup('<a href="/">Home</a>');
    document.documentElement.setAttribute('inert', '');
    const results = await axe.run({ runOnly: rules });
    assert.sameMembers(
      results.inapplicable.map(({ id }) => id),
      rules
    );
  });
});
