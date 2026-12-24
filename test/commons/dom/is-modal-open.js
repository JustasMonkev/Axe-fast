describe('dom.isModalOpen', () => {
  const html = axe.testUtils.html;

  const fixtureSetup = axe.testUtils.fixtureSetup;
  const isModalOpen = axe.commons.dom.isModalOpen;
  const dialogElSupport =
    typeof document.createElement('dialog').open !== 'undefined';

  it('returns true if there is a visible element with role=dialog', () => {
    fixtureSetup('<div role="dialog">Modal</div>');
    assert.isTrue(isModalOpen());
  });

  ['dialog ', 'Dialog', 'foo dialog'].forEach(role => {
    it(`returns true if there is a visible element with role="${role}"`, () => {
      fixtureSetup(`<div role="${role}">Modal</div>`);
      assert.isTrue(isModalOpen());
    });
  });

  it('returns true if there is a visible element with aria-modal=true', () => {
    fixtureSetup('<div aria-modal="true">Modal</div>');
    assert.isTrue(isModalOpen());
  });

  it('returns true if aria-modal=true is uppercase', () => {
    fixtureSetup('<div aria-modal="TRUE">Modal</div>');
    assert.isTrue(isModalOpen());
  });

  it('returns true if aria-modal=true is mixed case', () => {
    fixtureSetup('<div aria-modal="True">Modal</div>');
    assert.isTrue(isModalOpen());
  });

  it('returns true if aria-modal=true has surrounding whitespace', () => {
    fixtureSetup('<div aria-modal=" true ">Modal</div>');
    assert.isTrue(isModalOpen());
  });

  it('returns undefined if there is a visible element with aria-modal=false', () => {
    fixtureSetup('<div aria-modal="false">Modal</div>');
    assert.isUndefined(isModalOpen());
  });

  it('looks for a modal once during a run', () => {
    fixtureSetup('<div></div>');
    assert.isUndefined(isModalOpen());
    fixtureSetup('<div aria-modal="true">Modal</div>');
    assert.isTrue(isModalOpen());

    fixtureSetup('<div></div>');
    axe._cache.set('isRunning', true);
    assert.isUndefined(isModalOpen());
    const [vNode] = axe.utils.querySelectorAll(axe._tree, 'div > div');
    vNode.actualNode.setAttribute('role', 'dialog');
    vNode.actualNode.textContent = 'Modal';
    assert.isUndefined(isModalOpen());
  });

  it('returns undefined if a large positioned element does not cover all points', () => {
    for (const side of ['left', 'right']) {
      fixtureSetup(
        `<div style="position: fixed; top: 0; bottom: 0; width: 100%; ${side}: 20%">Panel</div>`
      );
      assert.isUndefined(isModalOpen());
    }
  });

  it('returns undefined if aria-modal has no valid value', () => {
    fixtureSetup('<div aria-modal="bogus">Modal</div>');
    assert.isUndefined(isModalOpen());
  });

  (dialogElSupport ? it : xit)(
    'returns true if there is a visible dialog element',
    () => {
      fixtureSetup('<dialog open><div>Modal</div></dialog>');
      assert.isTrue(isModalOpen());
    }
  );

  it('returns true if there is a visible absolutely positioned element with >= 75% width/height', () => {
    fixtureSetup(
      '<div style="position: absolute; top: 0; bottom: 0; left: 0; right: 0">Modal</div>'
    );
    assert.isTrue(isModalOpen());
  });

  it('returns true if there is a visible absolutely positioned element with >= 75% width/height and is not the top most element', () => {
    fixtureSetup(html`
      <div
        style="position: fixed; top: 0; bottom: 0; width: 100%; height: 100%; z-index: 99999; background: rgba(0,0,0,0.5);"
      >
        <div
          style="display: flex; align-items: center; justify-content: center; height: 100%;"
        >
          <div style="padding: 2rem; border: 1px solid; background: white;">
            Modal
          </div>
        </div>
      </div>
    `);
    assert.isTrue(isModalOpen());
  });

  it('returns true if modal opens like a drawer', () => {
    fixtureSetup(html`
      <div
        style="position: fixed; top: 0; bottom: 0; width: 100%; height: 100%; z-index: 99999; background: rgba(0,0,0,0.5);"
      >
        <div style="width: 25%; height: 100%;">
          <div
            style="padding: 2rem; border-right: 1px solid; background: white; height: 100%;"
          >
            Modal
          </div>
        </div>
      </div>
    `);
    assert.isTrue(isModalOpen());
  });

  it('returns undefined if the large element is painted behind the page', () => {
    fixtureSetup(html`
      <div
        style="position: fixed; inset: 0; z-index: -1; background: black"
      ></div>
      <h1>Hello</h1>
    `);
    assert.isUndefined(isModalOpen());
  });

  it('returns undefined if the large element is inside a container painted behind the page', () => {
    fixtureSetup(html`
      <div style="position: fixed; inset: 0 90% 90% 0; z-index: -1">
        <div style="position: fixed; inset: 0; z-index: 10"></div>
      </div>
      <h1>Hello</h1>
    `);
    assert.isUndefined(isModalOpen());
  });

  it('returns true if a backdrop with a negative z-index is inside a container above the page', () => {
    fixtureSetup(html`
      <div style="position: fixed; inset: 40%; z-index: 100">
        <div style="position: fixed; inset: 0; z-index: -1"></div>
        <div>Modal</div>
      </div>
    `);
    assert.isTrue(isModalOpen());
  });

  it('returns true if a modal is open above a background that is behind the page', () => {
    fixtureSetup(html`
      <div style="position: fixed; inset: 0; z-index: -1"></div>
      <div style="position: fixed; inset: 0; z-index: 10">Modal</div>
    `);
    assert.isTrue(isModalOpen());
  });

  it('returns undefined if there is no modal', () => {
    fixtureSetup('<div>Modal</div>');
    assert.isUndefined(isModalOpen());
  });

  it('returns undefined if there is a hidden element with role=dialog', () => {
    fixtureSetup('<div role="dialog" style="display: none">Modal</div>');
    assert.isUndefined(isModalOpen());
  });

  it('returns undefined if there is a hidden element with aria-modal=true', () => {
    fixtureSetup('<div aria-modal="true" style="display: none">Modal</div>');
    assert.isUndefined(isModalOpen());
  });

  (dialogElSupport ? it : xit)(
    'returns undefined if there is a hidden dialog element',
    () => {
      fixtureSetup('<dialog><div>Modal</div></dialog>');
      assert.isUndefined(isModalOpen());
    }
  );

  it('returns undefined if there is a visible absolutely positioned element with < 75% width/height', () => {
    fixtureSetup(
      '<div style="position: fixed; top: 0; bottom: 0; width: 50%; height: 50%; margin: 0 auto; transform: translateY(-50%);>Modal</div>'
    );
    assert.isUndefined(isModalOpen());
  });

  it('returns true for a modal behind the page that has no visible box', () => {
    fixtureSetup(html`
      <div style="position: absolute; z-index: -1">
        <div role="dialog" style="position: absolute; width: 0"></div>
        Text
      </div>
    `);
    assert.isTrue(isModalOpen());
  });
});
