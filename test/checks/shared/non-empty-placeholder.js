describe('non-empty-placeholder', () => {
  const fixture = document.getElementById('fixture');
  const checkSetup = axe.testUtils.checkSetup;
  const checkEvaluate = axe.testUtils.getCheckEvaluate('non-empty-placeholder');
  const checkContext = axe.testUtils.MockCheckContext();

  afterEach(() => {
    fixture.innerHTML = '';
    checkContext.reset();
  });

  it('should return true if a placeholder is present', () => {
    const params = checkSetup('<input id="target" placeholder="woohoo" />');

    assert.isTrue(checkEvaluate.apply(checkContext, params));
  });

  it('should return false if a placeholder is not present', () => {
    const params = checkSetup('<input id="target" />');

    assert.isFalse(checkEvaluate.apply(checkContext, params));
    assert.equal(checkContext._data.messageKey, 'noAttr');
  });

  it('should return false if a placeholder is present, but empty', () => {
    const params = checkSetup('<input id="target" placeholder=" " />');

    assert.isFalse(checkEvaluate.apply(checkContext, params));
    assert.equal(checkContext._data.messageKey, 'emptyAttr');
  });

  it('should return true for a placeholder on type=number', () => {
    const params = checkSetup(
      '<input id="target" type="number" placeholder="woohoo" />'
    );

    assert.isTrue(checkEvaluate.apply(checkContext, params));
  });

  it('should return true for a placeholder on a textarea', () => {
    const params = checkSetup(
      '<textarea id="target" placeholder="woohoo"></textarea>'
    );

    assert.isTrue(checkEvaluate.apply(checkContext, params));
  });

  it('should return false for a placeholder on a type that does not use it', () => {
    const params = checkSetup(
      '<input id="target" type="radio" placeholder="woohoo" />'
    );

    assert.isFalse(checkEvaluate.apply(checkContext, params));
    assert.equal(checkContext._data.messageKey, 'unsupportedType');
  });

  it('should collapse whitespace', () => {
    const params = checkSetup(
      '<input id="target" placeholder=" \t \n \r \t  \t\r\n " />'
    );

    assert.isFalse(checkEvaluate.apply(checkContext, params));
    assert.equal(checkContext._data.messageKey, 'emptyAttr');
  });

  it('should return false if the element only has empty labels', () => {
    [
      '<label for="target"> </label><input id="target" placeholder="woohoo" />',
      '<label><input id="target" placeholder="woohoo" /></label>'
    ].forEach(content => {
      const params = checkSetup(content);
      assert.isFalse(checkEvaluate.apply(checkContext, params));
      assert.equal(checkContext._data.messageKey, 'emptyLabel');
    });
  });

  it('should return true if a label has text, is hidden or names another element', () => {
    [
      '<label for="target"></label><label for="target">Text</label><input id="target" placeholder="woohoo" />',
      '<label for="target" hidden></label><input id="target" placeholder="woohoo" />',
      '<label for="target" aria-labelledby="ref"></label><i id="ref">Text</i><input id="target" placeholder="woohoo" />',
      '<label><input /><input id="target" placeholder="woohoo" /></label>'
    ].forEach(content => {
      const params = checkSetup(content);
      assert.isTrue(checkEvaluate.apply(checkContext, params), content);
    });
  });

  describe('labels property', () => {
    const { prototype } = window.HTMLInputElement;
    const descriptor = Object.getOwnPropertyDescriptor(prototype, 'labels');
    let reads;

    beforeEach(() => {
      reads = 0;
      Object.defineProperty(prototype, 'labels', {
        ...descriptor,
        get() {
          reads++;
          return descriptor.get.call(this);
        }
      });
    });

    afterEach(() => {
      Object.defineProperty(prototype, 'labels', descriptor);
    });

    it('is not read when the control has one possible label', () => {
      [
        '<label for="target"> </label><input id="target" placeholder="woohoo" />',
        '<label><input id="target" placeholder="woohoo" /></label>',
        '<label for="target"><input id="target" placeholder="woohoo" /></label>'
      ].forEach(content => {
        const params = checkSetup(content);
        axe._cache.set('isRunning', true);
        assert.isFalse(checkEvaluate.apply(checkContext, params), content);
        assert.equal(reads, 0, content);
      });
    });

    it('is read when the possible labels leave a doubt', () => {
      [
        [
          '<label for="target"></label><label><input id="target" placeholder="woohoo" /></label>',
          false
        ],
        [
          '<label for="target">Text</label><label><input id="target" placeholder="woohoo" /></label>',
          true
        ],
        [
          '<label><label><input id="target" placeholder="woohoo" /></label></label>',
          false
        ],
        [
          '<label><form><input name="closest" /><label><input id="target" placeholder="woohoo" /></label></form></label>',
          false
        ],
        [
          '<label for="other"><input id="target" placeholder="woohoo" /></label>',
          true
        ],
        [
          '<label for=""><input id="target" placeholder="woohoo" /></label>',
          true
        ],
        [
          '<label for="target"></label><i id="target"></i><input id="target" class="second" placeholder="woohoo" />',
          true,
          '.second'
        ]
      ].forEach(([content, expected, selector]) => {
        reads = 0;
        checkContext.reset();
        fixture.innerHTML = content;
        axe.teardown();
        const tree = axe.setup(fixture);
        const [vNode] = axe.utils.querySelectorAll(tree, selector ?? '#target');
        assert.equal(
          checkEvaluate.call(checkContext, vNode.actualNode, {}, vNode),
          expected,
          content
        );
        assert.isAbove(reads, 0, content);
      });
    });

    it('counts a label that starts to name the control during a run', () => {
      const params = checkSetup(
        '<label for="target"></label><label for="other">Text</label><input id="target" placeholder="woohoo" />'
      );
      axe._cache.set('isRunning', true);
      assert.isFalse(checkEvaluate.apply(checkContext, params));

      fixture.querySelector('[for="other"]').htmlFor = 'target';
      checkContext.reset();
      assert.isTrue(checkEvaluate.apply(checkContext, params));
    });

    it('counts a label that names an id with a NUL', () => {
      const params = checkSetup(
        '<label for="other">Text</label><label><input id="target" placeholder="woohoo" /></label>'
      );
      params[0].id = 'a\0b';
      fixture.querySelector('[for="other"]').htmlFor = 'a\0b';
      axe._cache.set('isRunning', true);
      assert.isTrue(checkEvaluate.apply(checkContext, params));
    });

    it('counts a label that names a new id of the control during a run', () => {
      const params = checkSetup(
        '<label for="new">Text</label><label><input id="target" placeholder="woohoo" /></label>'
      );
      axe._cache.set('isRunning', true);
      assert.isFalse(checkEvaluate.apply(checkContext, params));

      params[0].id = 'new';
      checkContext.reset();
      assert.isTrue(checkEvaluate.apply(checkContext, params));
    });

    it('is read in a shadow root', () => {
      const host = document.createElement('div');
      fixture.append(host);
      host.attachShadow({ mode: 'open' }).innerHTML =
        '<label for="target"></label><input id="target" placeholder="woohoo" />';
      const tree = axe.setup(fixture);
      const [vNode] = axe.utils.querySelectorAll(tree, 'input');
      assert.isFalse(
        checkEvaluate.call(checkContext, vNode.actualNode, {}, vNode)
      );
      assert.isAbove(reads, 0);
    });
  });
});
