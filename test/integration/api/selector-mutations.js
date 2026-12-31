describe('selectors when elements move during axe.run', () => {
  const { fixture } = axe.testUtils;

  beforeEach(() => {
    fixture.innerHTML =
      '<div id="a"><button></button></div><div id="b"><button>OK</button></div>';
  });

  it('reports the current parent after two buttons swap places', async () => {
    const [empty, named] = fixture.querySelectorAll('button');
    const pending = axe.run(fixture, { runOnly: ['button-name'] });
    fixture.lastChild.append(empty);
    fixture.firstChild.append(named);

    const { violations } = await pending;
    assert.deepEqual(violations[0].nodes[0].target, ['#b > button']);
  });

  it('reports a new wrapper next to a matching indexed sibling', async () => {
    const empty = fixture.querySelector('button');
    const pending = axe.run(fixture, { runOnly: ['button-name'] });
    const wrapper = document.createElement('div');
    fixture.append(wrapper);
    wrapper.append(empty);

    const { violations } = await pending;
    const [target] = violations[0].nodes[0].target;
    assert.include(target, 'div:nth-child(3) > button');
    assert.deepEqual([...document.querySelectorAll(target)], [empty]);
  });

  it('distinguishes a button from a new matching sibling', async () => {
    const pending = axe.run(fixture, { runOnly: ['button-name'] });
    fixture.firstChild.append(fixture.lastChild.firstChild);

    const { violations } = await pending;
    assert.deepEqual(violations[0].nodes[0].target, [
      '#a > button:nth-child(1)'
    ]);
  });

  it('does not reuse a selector after a synchronous move in a shadow root', async () => {
    const host = document.createElement('div');
    host.id = 'host';
    const root = host.attachShadow({ mode: 'open' });
    root.append(...fixture.children);
    fixture.append(host);
    const [empty, named] = root.querySelectorAll('button');
    const pending = axe.run(fixture, { runOnly: ['button-name'] });
    const before = axe.utils.getSelector(empty);
    root.lastChild.append(empty);
    root.firstChild.append(named);
    const after = axe.utils.getSelector(empty);
    await pending;

    assert.deepEqual(before, ['#host', '#a > button']);
    assert.deepEqual(after, ['#host', '#b > button']);
  });
});
