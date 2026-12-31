describe('p-as-heading-matches', () => {
  let rule;
  const fixture = document.getElementById('fixture');
  const queryFixture = axe.testUtils.queryFixture;

  beforeEach(() => {
    rule = axe.utils.getRule('p-as-heading');
  });

  afterEach(() => {
    fixture.innerHTML = '';
  });

  it('is a function', () => {
    assert.isFunction(rule.matches);
  });

  it('matches p elements', () => {
    fixture.innerHTML = '<p id="target">some text</p><p>some other text</p>';
    const target = fixture.querySelector('#target');

    assert.isTrue(rule.matches(target));
  });

  it('ignores p elements with a heading role', () => {
    const virtualNode = queryFixture(
      '<p id="target" role="heading" aria-level="1">some text</p><p>some other text</p>'
    );

    assert.isFalse(rule.matches(virtualNode.actualNode, virtualNode));
  });

  it('ignores the last p element in a list of children', () => {
    fixture.innerHTML = '<p>some text</p><p id="target">some other text</p>';
    const target = fixture.querySelector('#target');

    assert.isFalse(rule.matches(target));
  });

  it('ignores p elements that contains punctuation marks', () => {
    fixture.innerHTML =
      '<p id="target">A text. Paragraph?</p><p>some other text</p>';
    const target = fixture.querySelector('#target');

    assert.isFalse(rule.matches(target));
  });

  it('matches p elements with a single punctuation mark', () => {
    fixture.innerHTML = '<p id="target">A paragraph?</p><p>some other text</p>';
    const target = fixture.querySelector('#target');

    assert.isTrue(rule.matches(target));
  });

  it('ignores p elements that have no text-like characters', () => {
    fixture.innerHTML = '<p id="target"> \n\t\r </p><p>some other text</p>';
    const target = fixture.querySelector('#target');

    assert.isFalse(rule.matches(target));
  });

  it('ignores siblings that are not p elements', () => {
    fixture.innerHTML =
      '<p id="target">some text</p><div></div><p>some other text</p>';
    let target = fixture.querySelector('#target');

    assert.isTrue(rule.matches(target));

    fixture.innerHTML = '<p id="target">some text</p><div></div>';
    target = fixture.querySelector('#target');

    assert.isFalse(rule.matches(target));
  });

  it('ignores empty p elements as siblings', () => {
    fixture.innerHTML =
      '<p id="target">some text</p><p> <!-- nothing here --><img src="" alt="" /></p>';
    const target = fixture.querySelector('#target');

    assert.isFalse(rule.matches(target));
  });

  it('ignores the css of style elements', () => {
    fixture.innerHTML =
      '<p id="target">some text<style>a:hover, a:focus { color: red }</style></p><p>some other text</p>';
    let target = fixture.querySelector('#target');

    assert.isTrue(rule.matches(target));

    fixture.innerHTML =
      '<p id="target"><style>a { color: red }</style></p><p>some other text</p>';
    target = fixture.querySelector('#target');

    assert.isFalse(rule.matches(target));

    fixture.innerHTML =
      '<p id="target">some text</p><p><style>a { color: red }</style></p>';
    target = fixture.querySelector('#target');

    assert.isFalse(rule.matches(target));
  });

  it('finds a p element after other siblings, also a form with a control named nextElementSibling', () => {
    fixture.innerHTML =
      '<p id="target">some text</p>text<!-- comment --><p> </p><form><input name="nextElementSibling" /><input name="nodeName" /></form><p>some other text</p>';
    assert.isTrue(rule.matches(fixture.querySelector('#target')));

    fixture.lastChild.remove();
    assert.isFalse(rule.matches(fixture.querySelector('#target')));
  });

  it('sees siblings that are added or removed', () => {
    fixture.innerHTML = '<p id="target">some text</p>';
    const target = fixture.querySelector('#target');
    const sibling = document.createElement('p');
    sibling.textContent = 'some other text';

    assert.isFalse(rule.matches(target));
    fixture.append(sibling);
    assert.isTrue(rule.matches(target));
    fixture.prepend(sibling);
    assert.isFalse(rule.matches(target));
  });

  it('does not read the text of all siblings for each p element', () => {
    fixture.innerHTML = '<p>some text</p>'.repeat(50);
    const { prototype } = window.Node;
    const descriptor = Object.getOwnPropertyDescriptor(
      prototype,
      'textContent'
    );
    let reads = 0;
    Object.defineProperty(prototype, 'textContent', {
      ...descriptor,
      get() {
        reads++;
        return descriptor.get.call(this);
      }
    });

    try {
      const matching = [...fixture.children].filter(p => rule.matches(p));
      assert.lengthOf(matching, 49);
      assert.isAtMost(reads, 100);
    } finally {
      Object.defineProperty(prototype, 'textContent', descriptor);
    }
  });
});
