describe('object-is-loaded-matches', () => {
  const html = axe.testUtils.html;
  let rule, fixture;
  const data = `data:text/html,Object%20content`;

  async function delayedQueryFixture(markup) {
    fixture.innerHTML = markup;
    const object = fixture.querySelector('object');
    await new Promise(resolve => {
      object.addEventListener('load', resolve);
      object.addEventListener('error', resolve);
    });
    await new Promise(resolve => setTimeout(resolve, 250));
    const tree = axe.setup();
    return axe.commons.dom.queryDom(tree, '#target')[0];
  }

  before(() => {
    fixture = document.querySelector('#fixture');
    rule = axe.utils.getRule('object-alt');
  });

  afterEach(() => {
    fixture.innerHTML = '';
  });

  it(`returns true objects with hidden fallback content`, async () => {
    const vNode = await delayedQueryFixture(
      html`<object data="${data}" height="30" id="target">
        Fallback content
      </object>`
    );
    assert.isTrue(rule.matches(vNode.actualNode, vNode));
  });

  it(`returns false if the object shows any content`, async () => {
    const vNode = await delayedQueryFixture(
      html`<object data="invalid" height="30" id="target">
        Fallback content
      </object>`
    );
    assert.isFalse(rule.matches(vNode.actualNode, vNode));
  });

  it(`returns true if the object shows no content`, async () => {
    const vNode = await delayedQueryFixture(
      html`<object data="invalid" height="30" id="target"></object>`
    );
    // Ideally, this should be false, don't know it can be done
    assert.isTrue(rule.matches(vNode.actualNode, vNode));
  });

  it(`returns true if ranges have no getClientRects`, async () => {
    const vNode = await delayedQueryFixture(
      html`<object data="invalid" height="30" id="target">
        Fallback content
      </object>`
    );
    const range = { setStart() {}, setEnd() {} };
    const node = {
      childNodes: [],
      ownerDocument: { createRange: () => range }
    };
    assert.isTrue(rule.matches(node, vNode));
  });

  it(`returns false if the object has a role that doesn't require a name`, async () => {
    const vNode = await delayedQueryFixture(
      html`<object data="${data}" height="30" id="target" role="grid">
        Fallback content
      </object>`
    );
    assert.isFalse(rule.matches(vNode.actualNode, vNode));
  });
});
