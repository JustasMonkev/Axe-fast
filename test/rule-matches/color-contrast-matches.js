describe('color-contrast-matches', () => {
  const html = axe.testUtils.html;

  const fixture = document.getElementById('fixture');
  const shadowSupport =
    document.body && typeof document.body.attachShadow === 'function';
  let rule;

  beforeEach(() => {
    rule = axe.utils.getRule('color-contrast');
  });

  afterEach(() => {
    fixture.innerHTML = '';
    axe._tree = undefined;
  });

  it('is a function', () => {
    assert.isFunction(rule.matches);
  });

  it('should not match when there is no text', () => {
    fixture.innerHTML = html`
      <div style="color: yellow; background-color: white;" id="target"></div>
    `;
    const target = fixture.querySelector('#target');
    axe.testUtils.flatTreeSetup(fixture);
    assert.isFalse(rule.matches(target, axe.utils.getNodeFromTree(target)));
  });

  it('should match when there is text', () => {
    fixture.innerHTML = html`
      <div style="color: yellow; background-color: white;" id="target">
        My text
      </div>
    `;
    const target = fixture.querySelector('#target');
    axe.testUtils.flatTreeSetup(fixture);
    assert.isTrue(rule.matches(target, axe.utils.getNodeFromTree(target)));
  });

  it('should match transparent text on a background clipped to the text', () => {
    const vNode = axe.testUtils.queryFixture(
      '<p id="target" style="background: linear-gradient(red, blue); background-clip: text; -webkit-background-clip: text; color: transparent">My text</p>'
    );
    assert.isTrue(rule.matches(vNode.actualNode, vNode));
  });

  it('should match transparent text only when it has a visible stroke', () => {
    [
      ['1px black', true],
      ['1px transparent', false]
    ].forEach(([stroke, expected]) => {
      const vNode = axe.testUtils.queryFixture(
        `<p id="target" style="color: transparent; -webkit-text-stroke: ${stroke}">My text</p>`
      );
      assert.equal(rule.matches(vNode.actualNode, vNode), expected, stroke);
    });
  });

  it('should not match when text only contains emoji', () => {
    fixture.innerHTML = html`
      <div style="color: yellow; background-color: white;" id="target">🌎</div>
    `;
    const target = fixture.querySelector('#target');
    axe.testUtils.flatTreeSetup(fixture);
    assert.isFalse(rule.matches(target, axe.utils.getNodeFromTree(target)));
  });

  it('should not match when text only contains punctuation', () => {
    fixture.innerHTML = html`
      <div style="color: yellow; background-color: white;" id="target">
        &rlm;
      </div>
    `;
    const target = fixture.querySelector('#target');
    axe.testUtils.flatTreeSetup(fixture);
    assert.isFalse(rule.matches(target, axe.utils.getNodeFromTree(target)));
  });

  it('should match when text only contains nonBmp unicode', () => {
    fixture.innerHTML = html`
      <div style="color: yellow; background-color: white;" id="target">◓</div>
    `;
    const target = fixture.querySelector('#target');
    axe.testUtils.flatTreeSetup(fixture);
    assert.isTrue(rule.matches(target, axe.utils.getNodeFromTree(target)));
  });

  it('should not match when there is text that is out of the container', () => {
    fixture.innerHTML = html`
      <div
        style="color: yellow; text-indent: -9999px; background-color: white;"
        id="target"
      >
        My text
      </div>
    `;
    const target = fixture.querySelector('#target');
    axe.testUtils.flatTreeSetup(fixture);
    assert.isFalse(rule.matches(target, axe.utils.getNodeFromTree(target)));
  });

  it('should not match input when there is text that is out of the container', () => {
    fixture.innerHTML =
      '<input style="text-indent: -9999px" type="submit" value="Search" />';
    const target = fixture.querySelector('input');
    axe.testUtils.flatTreeSetup(fixture);
    assert.isFalse(rule.matches(target, axe.utils.getNodeFromTree(target)));
  });

  it('should not match select when there is text that is out of the container', () => {
    fixture.innerHTML = html`
      <select style="text-indent: -9999px">
        <option selected>My text</option>
      </select>
    `;
    const target = fixture.querySelector('select');
    axe.testUtils.flatTreeSetup(fixture);
    assert.isFalse(rule.matches(target, axe.utils.getNodeFromTree(target)));
  });

  it('should not match textarea when there is text that is out of the container', () => {
    fixture.innerHTML =
      '<textarea style="text-indent: -9999px">My text</textarea>';
    const target = fixture.querySelector('textarea');
    axe.testUtils.flatTreeSetup(fixture);
    assert.isFalse(rule.matches(target, axe.utils.getNodeFromTree(target)));
  });

  it('should not match when there is text that is out of the container with overflow hidden', () => {
    fixture.innerHTML = html`
      <div
        style="color: yellow; width: 100px; overflow: hidden; text-indent: 200px; background-color: white;"
        id="target"
      >
        text
      </div>
    `;
    const target = fixture.querySelector('#target');
    axe.testUtils.flatTreeSetup(fixture);
    assert.isFalse(rule.matches(target, axe.utils.getNodeFromTree(target)));
  });

  it('should match when there is text that is in the scroll reach of container', () => {
    fixture.innerHTML = html`
      <div
        style="color: yellow; width: 100px; overflow: scroll; text-indent: 200px; background-color: white;"
        id="target"
      >
        text
      </div>
    `;
    const target = fixture.querySelector('#target');
    axe.testUtils.flatTreeSetup(fixture);
    assert.isTrue(rule.matches(target, axe.utils.getNodeFromTree(target)));
  });

  it('should match when there is text that is only partially out of the container', () => {
    fixture.innerHTML = html`
      <div
        style="color: yellow; text-indent: -20px; background-color: white;"
        id="target"
      >
        My text
      </div>
    `;
    const target = fixture.querySelector('#target');
    axe.testUtils.flatTreeSetup(fixture);
    assert.isTrue(rule.matches(target, axe.utils.getNodeFromTree(target)));
  });

  it('should match <input type="text">', () => {
    fixture.innerHTML = '<input type="text">';
    const target = fixture.querySelector('input');
    axe.testUtils.flatTreeSetup(fixture);
    assert.isTrue(rule.matches(target, axe.utils.getNodeFromTree(target)));
  });

  it('should not match <input type="hidden">', () => {
    fixture.innerHTML = '<input type="hidden">';
    const target = fixture.querySelector('input');
    axe.testUtils.flatTreeSetup(fixture);
    assert.isFalse(rule.matches(target, axe.utils.getNodeFromTree(target)));
  });

  it('should not match <input type="checkbox">', () => {
    fixture.innerHTML = '<input type="checkbox">';
    const target = fixture.querySelector('input');
    axe.testUtils.flatTreeSetup(fixture);
    assert.isFalse(rule.matches(target, axe.utils.getNodeFromTree(target)));
  });

  it('should not match <input type="radio">', () => {
    fixture.innerHTML = '<input type="radio">';
    const target = fixture.querySelector('input');
    axe.testUtils.flatTreeSetup(fixture);
    assert.isFalse(rule.matches(target, axe.utils.getNodeFromTree(target)));
  });

  it('should not match <input type="color">', () => {
    fixture.innerHTML = '<input type="color">';
    const target = fixture.querySelector('input');
    axe.testUtils.flatTreeSetup(fixture);
    // Some browsers will fallback to type=text for unknown input types (looking at you IE)
    if (target.type === 'color') {
      assert.isFalse(rule.matches(target, axe.utils.getNodeFromTree(target)));
    }
  });

  it('should not match <input type="range">', () => {
    fixture.innerHTML = '<input type="range">';
    const target = fixture.querySelector('input');
    axe.testUtils.flatTreeSetup(fixture);
    // Some browsers will fallback to type=text for unknown input types (looking at you IE)
    if (target.type === 'range') {
      assert.isFalse(rule.matches(target, axe.utils.getNodeFromTree(target)));
    }
  });

  it('should match <select> with options', () => {
    fixture.innerHTML = '<select><option>Hello</option></select>';
    const target = fixture.querySelector('select');
    axe.testUtils.flatTreeSetup(fixture);
    assert.isTrue(rule.matches(target, axe.utils.getNodeFromTree(target)));
  });

  it('should not match <select> with no options', () => {
    fixture.innerHTML = '<select></select>';
    const target = fixture.querySelector('select');
    axe.testUtils.flatTreeSetup(fixture);
    assert.isFalse(rule.matches(target, axe.utils.getNodeFromTree(target)));
  });

  it('should match <textarea>', () => {
    fixture.innerHTML = '<textarea></textarea>';
    const target = fixture.querySelector('textarea');
    axe.testUtils.flatTreeSetup(fixture);
    assert.isTrue(rule.matches(target, axe.utils.getNodeFromTree(target)));
  });

  it('should not match <option>', () => {
    fixture.innerHTML = '<select><option>hi</option></select>';
    const target = fixture.querySelector('option');
    axe.testUtils.flatTreeSetup(fixture);
    assert.isFalse(rule.matches(target, axe.utils.getNodeFromTree(target)));
  });

  it('should not match inputs that are disabled', () => {
    fixture.innerHTML = '<input type="text" disabled>';
    const target = fixture.querySelector('input');
    axe.testUtils.flatTreeSetup(fixture);
    assert.isFalse(rule.matches(target, axe.utils.getNodeFromTree(target)));
  });

  it('should not match a disabled implicit label child', () => {
    fixture.innerHTML = html`
      <label>
        <input
          type="checkbox"
          style="position: absolute;display: inline-block;width: 1.5rem;height: 1.5rem;opacity: 0;"
          disabled
          checked
        />
        <span
          style="background-color:rgba(0, 0, 0, 0.26);display:inline-block;width: 1.5rem;height: 1.5rem;"
          aria-hidden="true"
        ></span>
        <span style="color:rgba(0, 0, 0, 0.38);" id="target">Baseball</span>
      </label>
    `;
    const target = fixture.querySelector('#target');
    axe.testUtils.flatTreeSetup(fixture);
    const result = rule.matches(target, axe.utils.getNodeFromTree(target));
    assert.isFalse(result);
  });

  it('should match a label with a disabled hidden or button input of any letter case', () => {
    for (const type of ['hidden', 'HIDDEN', 'Button', 'SUBMIT']) {
      fixture.innerHTML = `<label id="target">Label <input type="${type}" disabled></label>`;
      const target = fixture.querySelector('#target');
      axe.testUtils.flatTreeSetup(fixture);
      assert.isTrue(
        rule.matches(target, axe.utils.getNodeFromTree(target)),
        type
      );
    }
  });

  it('should not match <textarea disabled>', () => {
    fixture.innerHTML = '<textarea disabled></textarea>';
    const target = fixture.querySelector('textarea');
    axe.testUtils.flatTreeSetup(fixture);
    assert.isFalse(rule.matches(target, axe.utils.getNodeFromTree(target)));
  });

  it('should not match <select> with options', () => {
    fixture.innerHTML = '<select disabled><option>Hello</option></select>';
    const target = fixture.querySelector('select');
    axe.testUtils.flatTreeSetup(fixture);
    assert.isFalse(rule.matches(target, axe.utils.getNodeFromTree(target)));
  });

  it('should match <button>', () => {
    fixture.innerHTML = '<button>hi</button>';
    const target = fixture.querySelector('button');
    axe.testUtils.flatTreeSetup(fixture);
    assert.isTrue(rule.matches(target, axe.utils.getNodeFromTree(target)));
  });

  it('should not match <button disabled>', () => {
    fixture.innerHTML = '<button disabled>hi</button>';
    const target = fixture.querySelector('button');
    axe.testUtils.flatTreeSetup(fixture);
    assert.isFalse(rule.matches(target, axe.utils.getNodeFromTree(target)));
  });

  it('should not match <button disabled><span></span></button>', () => {
    fixture.innerHTML = '<button disabled><span>Hi</span></button>';
    const target = fixture.querySelector('button');
    axe.testUtils.flatTreeSetup(fixture);
    assert.isFalse(
      rule.matches(
        target.querySelector('span'),
        axe.utils.getNodeFromTree(target.querySelector('span'))
      )
    );
  });

  it('should not match <button disabled><span><i></i></span></button>', () => {
    fixture.innerHTML = '<button disabled><span><i>Hi</i></span></button>';
    const target = fixture.querySelector('button');
    axe.testUtils.flatTreeSetup(fixture);
    assert.isFalse(
      rule.matches(
        target.querySelector('i'),
        axe.utils.getNodeFromTree(target.querySelector('i'))
      )
    );
  });

  it('should not match <input type=image>', () => {
    fixture.innerHTML = '<input type="image">';
    const target = fixture.querySelector('input');
    axe.testUtils.flatTreeSetup(fixture);
    assert.isFalse(rule.matches(target, axe.utils.getNodeFromTree(target)));
  });

  it("should not match a disabled input's label - explicit label", () => {
    fixture.innerHTML =
      '<label for="t1">Test</label><input type="text" id="t1" disabled>';
    const target = fixture.querySelector('label');
    axe.testUtils.flatTreeSetup(fixture);
    assert.isFalse(rule.matches(target, axe.utils.getNodeFromTree(target)));
  });

  it("should not match an aria-disabled input's label - explicit label", () => {
    fixture.innerHTML =
      '<label for="t1">Test</label><input type="text" id="t1" aria-disabled="true">';
    const target = fixture.querySelector('label');
    axe.testUtils.flatTreeSetup(fixture);
    assert.isFalse(rule.matches(target, axe.utils.getNodeFromTree(target)));
  });

  it("should not match a parent aria-disabled input's label - explicit label", () => {
    fixture.innerHTML =
      '<label for="t1">Test</label><div aria-disabled="true"><input type="text" id="t1"></div>';
    const target = fixture.querySelector('label');
    axe.testUtils.flatTreeSetup(fixture);
    assert.isFalse(rule.matches(target, axe.utils.getNodeFromTree(target)));
  });

  it("should not match a disabled input's label - implicit label (input)", () => {
    fixture.innerHTML = '<label>Test<input type="text" disabled></label>';
    const target = fixture.querySelector('label');
    axe.testUtils.flatTreeSetup(fixture);
    assert.isFalse(rule.matches(target, axe.utils.getNodeFromTree(target)));
  });

  it("should not match a disabled input's label - implicit label (textarea)", () => {
    fixture.innerHTML = '<label>Test<textarea disabled>Hi</textarea></label>';
    const target = fixture.querySelector('label');
    axe.testUtils.flatTreeSetup(fixture);
    assert.isFalse(rule.matches(target, axe.utils.getNodeFromTree(target)));
  });

  it("should not match a disabled input's label - implicit label (select)", () => {
    fixture.innerHTML =
      '<label>Test<select disabled><option>Test</option></select></label>';
    const target = fixture.querySelector('label');
    axe.testUtils.flatTreeSetup(fixture);
    assert.isFalse(rule.matches(target, axe.utils.getNodeFromTree(target)));
  });

  it("should not match a disabled input's label - aria-labelledby", () => {
    fixture.innerHTML =
      '<div id="t1">Test</div><input type="text" aria-labelledby="bob t1 fred" disabled>';
    const target = fixture.querySelector('div');
    axe.testUtils.flatTreeSetup(fixture);
    assert.isFalse(rule.matches(target, axe.utils.getNodeFromTree(target)));
  });

  it('should match when at least one input is not disabled - aria-labelledby', () => {
    fixture.innerHTML = html`
      <div id="t1">Test</div>
      <input type="text" aria-labelledby="t1" disabled />
      <input type="text" aria-labelledby="t1" />
    `;
    const target = fixture.querySelector('div');
    axe.testUtils.flatTreeSetup(fixture);
    assert.isTrue(rule.matches(target, axe.utils.getNodeFromTree(target)));
  });

  it('should exclude a directly referenced description even with a duplicate id', function () {
    if (!('ariaDescribedByElements' in window.Element.prototype)) {
      this.skip();
    }
    fixture.innerHTML = html`
      <input disabled />
      <p id="hint">Unrelated warning</p>
      <p id="hint">Help text</p>
    `;
    const [warning, hint] = fixture.querySelectorAll('p');
    fixture.querySelector('input').ariaDescribedByElements = [hint];
    axe.testUtils.flatTreeSetup(fixture);
    assert.isTrue(rule.matches(warning, axe.utils.getNodeFromTree(warning)));
    assert.isFalse(rule.matches(hint, axe.utils.getNodeFromTree(hint)));
  });

  ['aria-describedby', 'aria-errormessage'].forEach(attr => {
    describe(`text referenced with ${attr}`, () => {
      function matchesTarget(content) {
        fixture.innerHTML = content;
        const target = fixture.querySelector('#target');
        axe.testUtils.flatTreeSetup(fixture);
        return rule.matches(target, axe.utils.getNodeFromTree(target));
      }

      it('should not match when used only by a disabled control', () => {
        assert.isFalse(
          matchesTarget(html`
            <p id="target">Help text</p>
            <textarea ${attr}="before target after" disabled></textarea>
          `)
        );
      });

      it('should match when an enabled control references the text after a tab', () => {
        assert.isTrue(
          matchesTarget(html`
            <p id="target">Help text</p>
            <p id="other">More</p>
            <input ${attr}="other&#9;target" />
            <input ${attr}="target" disabled />
          `)
        );
      });

      it('should exclude only the first element with the referenced id', () => {
        fixture.innerHTML = html`
          <input ${attr}="hint" disabled />
          <p id="hint">Help text</p>
          <p id="hint">Unrelated warning</p>
        `;
        axe.testUtils.flatTreeSetup(fixture);
        const [hint, warning] = fixture.querySelectorAll('p');
        assert.isFalse(rule.matches(hint, axe.utils.getNodeFromTree(hint)));
        assert.isTrue(
          rule.matches(warning, axe.utils.getNodeFromTree(warning))
        );
      });

      it('should not match a descendant when used only by an aria-disabled control', () => {
        assert.isFalse(
          matchesTarget(html`
            <p id="hint"><span id="target">Help text</span></p>
            <div role="textbox" aria-disabled="true" ${attr}="hint"></div>
          `)
        );
      });

      it('should not match inside a focusable container', () => {
        assert.isFalse(
          matchesTarget(html`
            <div role="dialog" tabindex="-1">
              <p id="target">Help text</p>
              <input ${attr}="target" disabled />
            </div>
          `)
        );
      });

      it('should match when used by an enabled control too', () => {
        assert.isTrue(
          matchesTarget(html`
            <p id="target">Help text</p>
            <input ${attr}="target" disabled />
            <input ${attr}="target" />
          `)
        );
      });

      it('should match when a focusable ancestor describes an enabled control', () => {
        assert.isTrue(
          matchesTarget(html`
            <div id="group" tabindex="0">
              <span id="target">Help text</span>
            </div>
            <input ${attr}="group" />
            <input ${attr}="target" disabled />
          `)
        );
      });

      it('should match a focusable description of a disabled control', () => {
        assert.isTrue(
          matchesTarget(html`
            <div id="target" tabindex="0">Help text</div>
            <input ${attr}="target" disabled />
          `)
        );
      });

      it('should match when it labels an enabled control with aria-labelledby', () => {
        assert.isTrue(
          matchesTarget(html`
            <p id="target">Help text</p>
            <input ${attr}="target" disabled />
            <input aria-labelledby="target" />
          `)
        );
      });

      it('should match when it is the explicit label of an enabled control', () => {
        assert.isTrue(
          matchesTarget(html`
            <label id="target" for="enabled">Help text</label>
            <input id="enabled" />
            <input ${attr}="target" disabled />
          `)
        );
      });

      it('should match when it is the implicit label of an enabled button', () => {
        assert.isTrue(
          matchesTarget(html`
            <label id="hint"
              ><button type="button"></button
              ><span id="target">Search</span></label
            >
            <textarea ${attr}="hint" disabled></textarea>
          `)
        );
      });

      it('should match text inside an enabled link', () => {
        assert.isTrue(
          matchesTarget(html`
            <p id="hint">
              Help text <a href="#guide"><span id="target">Guide</span></a>
            </p>
            <textarea ${attr}="hint" disabled></textarea>
          `)
        );
      });

      [
        '<a href="#guide"><b><span id="target">Text</span></b></a>',
        '<a href="#guide" role="listitem"><span id="target">Text</span></a>',
        '<button><span id="target">Text</span></button>',
        '<details open><summary><span id="target">Text</span></summary></details>',
        '<div role="option"><span id="target">Text</span></div>',
        '<div contenteditable="true"><span id="target">Text</span></div>'
      ].forEach(control => {
        it(`should match when only the text inside is referenced - ${control}`, () => {
          assert.isTrue(
            matchesTarget(`${control}<input ${attr}="target" disabled />`)
          );
        });
      });

      it('should match slotted text inside an enabled link', () => {
        fixture.innerHTML = html`
          <div id="host"><span id="target">Text</span></div>
          <input ${attr}="target" disabled />
        `;
        fixture
          .querySelector('#host')
          .attachShadow({ mode: 'open' }).innerHTML =
          '<a href="#guide"><slot></slot></a>';
        axe.testUtils.flatTreeSetup(fixture);
        const target = fixture.querySelector('#target');
        assert.isTrue(rule.matches(target, axe.utils.getNodeFromTree(target)));
      });

      [
        '<a><span id="target">Text</span></a>',
        '<details open><span id="target">Text</span></details>',
        '<div role="region" tabindex="0"><span id="target">Text</span></div>',
        '<div role="gridcell" tabindex="-1"><span id="target">Text</span></div>',
        '<form><input name="isContentEditable" /><span id="target">Text</span></form>'
      ].forEach(container => {
        it(`should not match when only the text inside is referenced - ${container}`, () => {
          assert.isFalse(
            matchesTarget(`${container}<input ${attr}="target" disabled />`)
          );
        });
      });
    });
  });

  it('should not match when inputs are disabled by an ancestor - aria-labelledby', () => {
    fixture.innerHTML = html`
      <div id="t1">Test</div>
      <fieldset disabled>
        <input type="text" aria-labelledby="t1" />
        <input type="text" aria-labelledby="t1" />
      </fieldset>
    `;
    const target = fixture.querySelector('div');
    axe.testUtils.flatTreeSetup(fixture);
    assert.isFalse(rule.matches(target, axe.utils.getNodeFromTree(target)));
  });

  it('should not match aria-disabled=true', () => {
    fixture.innerHTML = '<div aria-disabled="true">hi</div>';
    const target = fixture.querySelector('div');
    axe.testUtils.flatTreeSetup(fixture);
    assert.isFalse(rule.matches(target, axe.utils.getNodeFromTree(target)));
  });

  it('should not match a descendant of aria-disabled=true', () => {
    fixture.innerHTML = '<div aria-disabled="true"><span>hi</span></div>';
    const target = fixture.querySelector('span');
    axe.testUtils.flatTreeSetup(fixture);
    assert.isFalse(rule.matches(target, axe.utils.getNodeFromTree(target)));
  });

  it("should not match an aria-disabled input's label - aria-labelledby", () => {
    fixture.innerHTML = html`
      <div id="t1"><span>Test</span></div>
      <div
        role="textbox"
        aria-labelledby="bob t1 fred"
        aria-disabled="true"
      ></div>
    `;
    const target = fixture.querySelector('span');
    axe.testUtils.flatTreeSetup(fixture);
    assert.isFalse(rule.matches(target, axe.utils.getNodeFromTree(target)));
  });

  it("should not match a disabled control's label - ariaLabelledByElements", function () {
    if (!('ariaLabelledByElements' in window.Element.prototype)) {
      this.skip();
    }
    fixture.innerHTML = '<div>Test</div><button disabled></button>';
    const target = fixture.querySelector('div');
    fixture.querySelector('button').ariaLabelledByElements = [target];
    axe.testUtils.flatTreeSetup(fixture);
    assert.isFalse(rule.matches(target, axe.utils.getNodeFromTree(target)));
  });

  it("should not match a disabled control's label - elementInternals", () => {
    fixture.innerHTML = '<div>Test</div><x-control></x-control>';
    const target = fixture.querySelector('div');
    axe.testUtils.flatTreeSetup(fixture);
    axe.utils.getNodeFromTree(
      fixture.querySelector('x-control')
    ).elementInternals = {
      ariaDisabled: 'true',
      ariaLabelledByElements: [target]
    };
    assert.isFalse(rule.matches(target, axe.utils.getNodeFromTree(target)));
  });

  it('should match the label of an enabled control - ariaLabelledByElements', function () {
    if (!('ariaLabelledByElements' in window.Element.prototype)) {
      this.skip();
    }
    fixture.innerHTML = '<div>Test</div><button></button>';
    const target = fixture.querySelector('div');
    fixture.querySelector('button').ariaLabelledByElements = [target];
    axe.testUtils.flatTreeSetup(fixture);
    assert.isTrue(rule.matches(target, axe.utils.getNodeFromTree(target)));
  });

  it('should not match a descendant of a disabled fieldset', () => {
    fixture.innerHTML =
      '<fieldset disabled><label>hi <input type="checkbox"></label></fieldset>';
    const target = fixture.querySelector('label');
    axe.testUtils.flatTreeSetup(fixture);
    assert.isFalse(rule.matches(target, axe.utils.getNodeFromTree(target)));
  });

  it('should match help for an input in only the first legend of a disabled fieldset', () => {
    fixture.innerHTML = html`
      <fieldset disabled>
        <legend><input aria-describedby="first" /></legend>
        <legend><input aria-describedby="second" /></legend>
      </fieldset>
      <p id="first">First hint</p>
      <p id="second">Second hint</p>
    `;
    axe.testUtils.flatTreeSetup(fixture);
    const [first, second] = fixture.querySelectorAll('p');
    assert.isTrue(rule.matches(first, axe.utils.getNodeFromTree(first)));
    assert.isFalse(rule.matches(second, axe.utils.getNodeFromTree(second)));
  });

  [
    '<legend><a href="/x" aria-describedby="hint">Go</a></legend>',
    '<a href="/x" aria-describedby="hint">Go</a>',
    '<div role="button" tabindex="0" aria-describedby="hint">Go</div>'
  ].forEach(control => {
    it(`should match help in a disabled fieldset for ${control}`, () => {
      fixture.innerHTML = html`
        <fieldset disabled>${control}</fieldset>
        <p id="hint">Help text</p>
      `;
      axe.testUtils.flatTreeSetup(fixture);
      const hint = fixture.querySelector('#hint');
      assert.isTrue(rule.matches(hint, axe.utils.getNodeFromTree(hint)));
    });
  });

  it('should match help for an input slotted into a disabled fieldset', () => {
    fixture.innerHTML = html`
      <div id="host"><input aria-describedby="hint" /></div>
      <p id="hint">Help text</p>
    `;
    fixture.querySelector('#host').attachShadow({ mode: 'open' }).innerHTML =
      '<fieldset disabled><slot></slot></fieldset>';
    axe.testUtils.flatTreeSetup(fixture);
    const hint = fixture.querySelector('#hint');
    assert.isTrue(rule.matches(hint, axe.utils.getNodeFromTree(hint)));
  });

  it('should exclude help for a first legend control that inherits aria-disabled', () => {
    fixture.innerHTML = html`
      <fieldset disabled aria-disabled="true">
        <legend><button aria-errormessage="hint">Save</button></legend>
      </fieldset>
      <p id="hint">Error text</p>
    `;
    axe.testUtils.flatTreeSetup(fixture);
    const hint = fixture.querySelector('#hint');
    assert.isFalse(rule.matches(hint, axe.utils.getNodeFromTree(hint)));
  });

  it('should not match a descendant of an explicit label for a disabled input', () => {
    fixture.innerHTML =
      '<input id="input" type="checkbox" disabled><label for="input"><span>hi</span></label>';
    const target = fixture.querySelector('span');
    axe.testUtils.flatTreeSetup(fixture);
    assert.isFalse(rule.matches(target, axe.utils.getNodeFromTree(target)));
  });

  it('should not match a descendant of an implicit label for a disabled input', () => {
    fixture.innerHTML =
      '<label for="input"><span>hi</span><input id="input" type="checkbox" disabled></label>';
    const target = fixture.querySelector('span');
    axe.testUtils.flatTreeSetup(fixture);
    assert.isFalse(rule.matches(target, axe.utils.getNodeFromTree(target)));
  });

  it('should not match inert', () => {
    fixture.innerHTML = '<div inert>hi</div>';
    const target = fixture.querySelector('div');
    axe.testUtils.flatTreeSetup(fixture);
    assert.isFalse(rule.matches(target, axe.utils.getNodeFromTree(target)));
  });

  it('should not match a descendant of inert', () => {
    fixture.innerHTML = '<div inert><span>hi</span></div>';
    const target = fixture.querySelector('span');
    axe.testUtils.flatTreeSetup(fixture);
    assert.isFalse(rule.matches(target, axe.utils.getNodeFromTree(target)));
  });

  it('should not match text outside overflow', () => {
    fixture.innerHTML = html`
      <div style="overflow: hidden; width: 50px;">
        <div style="overflow: hidden; width: 25px">
          <div id="target" style="padding-left: 65px;">Hello World</div>
        </div>
      </div>
    `;
    const target = fixture.querySelector('#target');
    axe.testUtils.flatTreeSetup(fixture);
    assert.isFalse(rule.matches(target, axe.utils.getNodeFromTree(target)));
  });

  it('should match text outside overflow that can be scrolled into view', () => {
    fixture.innerHTML = html`
      <div style="overflow: hidden; height: 100px;">
        <div style="overflow: auto; height: 100px">
          <div id="target" style="padding-top: 1000px;">Hello World</div>
        </div>
      </div>
    `;
    const target = fixture.querySelector('#target');
    axe.testUtils.flatTreeSetup(fixture);
    assert.isTrue(rule.matches(target, axe.utils.getNodeFromTree(target)));
  });

  it('should not match text with font-size: 0', () => {
    fixture.innerHTML = '<div style="font-size: 0">hi</div>';
    const target = fixture.querySelector('div');
    axe.testUtils.flatTreeSetup(fixture);
    assert.isFalse(rule.matches(target, axe.utils.getNodeFromTree(target)));
  });

  if (shadowSupport) {
    it('should match a descendant of an element across a shadow boundary', () => {
      fixture.innerHTML = html`
        <div id="parent" style="background-color: #000;"></div>
      `;

      const shadowRoot = document
        .getElementById('parent')
        .attachShadow({ mode: 'open' });
      shadowRoot.innerHTML =
        '<div id="shadowTarget" style="color: #333">Text</div>';

      const shadowTarget =
        fixture.firstElementChild.shadowRoot.querySelector('#shadowTarget');
      axe.testUtils.flatTreeSetup(fixture);
      assert.isTrue(
        rule.matches(shadowTarget, axe.utils.getNodeFromTree(shadowTarget))
      );
    });

    it('should look at the correct root node when looking up an explicit label and disabled input', () => {
      fixture.innerHTML = html`
        <div id="parent">
          <input id="input" />
        </div>
      `;

      const shadowRoot = document
        .getElementById('parent')
        .attachShadow({ mode: 'open' });
      shadowRoot.innerHTML = html`
        <div id="shadowParent">
          <label for="input" id="shadowLabel">Label</label>
          <input id="input" disabled />
        </div>
      `;

      const shadowLabel =
        fixture.firstElementChild.shadowRoot.querySelector('#shadowLabel');
      axe.testUtils.flatTreeSetup(fixture);
      assert.isFalse(
        rule.matches(shadowLabel, axe.utils.getNodeFromTree(shadowLabel))
      );
    });

    it('should look at the correct root node when looking up implicit label and disabled input', () => {
      fixture.innerHTML = html`
        <div id="parent">
          <input />
        </div>
      `;

      const shadowRoot = document
        .getElementById('parent')
        .attachShadow({ mode: 'open' });
      shadowRoot.innerHTML = html`
        <div id="shadowParent">
          <label id="shadowLabel">Label <input disabled /></label>
        </div>
      `;

      const shadowLabel =
        fixture.firstElementChild.shadowRoot.querySelector('#shadowLabel');
      axe.testUtils.flatTreeSetup(fixture);
      assert.isFalse(
        rule.matches(shadowLabel, axe.utils.getNodeFromTree(shadowLabel))
      );
    });

    it("should look at the correct root node for a disabled control's label associated w/ aria-labelledby", () => {
      fixture.innerHTML = html`
        <div id="parent">
          <input id="input" />
        </div>
      `;

      const shadowRoot = document
        .getElementById('parent')
        .attachShadow({ mode: 'open' });
      shadowRoot.innerHTML = html`
        <div id="shadowParent">
          <label id="shadowLabel">Label</label>
          <input aria-labelledby="shadowLabel" disabled />
        </div>
      `;

      const shadowLabel =
        fixture.firstElementChild.shadowRoot.querySelector('#shadowLabel');
      axe.testUtils.flatTreeSetup(fixture);
      assert.isFalse(
        rule.matches(shadowLabel, axe.utils.getNodeFromTree(shadowLabel))
      );
    });

    it('should handle input/label spread across the shadow boundary', () => {
      fixture.innerHTML = '<label>Text <div id="firstChild"></div></label>';

      const container = document.getElementById('firstChild');
      const shadowRoot = container.attachShadow({ mode: 'open' });
      shadowRoot.innerHTML = '<input type="text" id="input" disabled />';

      const shadowTarget = container.shadowRoot.querySelector('#input');
      axe.testUtils.flatTreeSetup(fixture);
      assert.isFalse(
        rule.matches(shadowTarget, axe.utils.getNodeFromTree(shadowTarget))
      );
    });

    it('should look at the children of a virtual node for overlap', () => {
      fixture.innerHTML = html`
        <div id="parent">
          <div
            id="firstChild"
            style="background-color: #ccc; color: #fff;"
          ></div>
        </div>
      `;

      const shadowRoot = document
        .getElementById('firstChild')
        .attachShadow({ mode: 'open' });
      shadowRoot.innerHTML = html`
        Some text
        <p style="color: #fff;" id="shadowTarget">Other text</p>
      `;

      const firstChild = fixture.querySelector('#firstChild');
      axe.testUtils.flatTreeSetup(fixture);
      assert.isTrue(
        rule.matches(firstChild, axe.utils.getNodeFromTree(firstChild))
      );
    });

    it('should handle an input added through slotted content', () => {
      fixture.innerHTML = html`
        <label
          >Option 1
          <span class="slotted">
            <input type="text" name="slottedLabel" /> </span
        ></label>
      `;

      function createContentSlotted() {
        const group = document.createElement('span');
        group.innerHTML = '<slot></slot>';
        return group;
      }

      const slotted = fixture.querySelector('.slotted');
      const shadowRoot = slotted.attachShadow({ mode: 'open' });
      shadowRoot.appendChild(createContentSlotted());

      const input = slotted.querySelector('input');
      axe.testUtils.flatTreeSetup(fixture);
      assert.isTrue(rule.matches(input, axe.utils.getNodeFromTree(input)));
    });
  }

  it('should still report other nodes when a labelled part of the page is removed during the run', async () => {
    fixture.innerHTML = html`
      <div id="removed">
        <label for="input">Name</label>
        <input id="input" />
      </div>
      <p id="kept" style="background: #fff; color: #aaa">Hello</p>
    `;
    const run = axe.run(fixture, { runOnly: ['color-contrast'] });
    fixture.querySelector('#removed').remove();
    const { violations, incomplete } = await run;

    assert.lengthOf(incomplete, 0);
    assert.deepEqual(
      violations.map(({ nodes }) => nodes.map(({ target }) => target)),
      [[['#kept']]]
    );
  });

  describe('form-associated custom elements', () => {
    before(() => {
      if (!customElements.get('color-contrast-form-associated')) {
        customElements.define(
          'color-contrast-form-associated',
          class extends HTMLElement {
            static formAssociated = true;
          }
        );
        customElements.define(
          'color-contrast-custom',
          class extends HTMLElement {}
        );
        customElements.define(
          'color-contrast-form-associated-input',
          class extends HTMLElement {
            static formAssociated = true;
            connectedCallback() {
              if (!this.shadowRoot) {
                this.attachShadow({ mode: 'open' }).innerHTML =
                  '<input id="shadow-input" value="Typed text" style="color:#cccccc">';
              }
            }
          }
        );
      }
    });

    it('should not match a disabled form-associated custom element', () => {
      fixture.innerHTML =
        '<color-contrast-form-associated id="target" disabled>Name</color-contrast-form-associated>';
      const target = fixture.querySelector('#target');
      axe.testUtils.flatTreeSetup(fixture);
      assert.isFalse(rule.matches(target, axe.utils.getNodeFromTree(target)));
    });

    it('should exclude help for a form-associated custom element disabled by a fieldset', () => {
      fixture.innerHTML = html`
        <fieldset disabled>
          <color-contrast-form-associated
            aria-describedby="hint"
          ></color-contrast-form-associated>
        </fieldset>
        <p id="hint">Help text</p>
      `;
      axe.testUtils.flatTreeSetup(fixture);
      const hint = fixture.querySelector('#hint');
      assert.isFalse(rule.matches(hint, axe.utils.getNodeFromTree(hint)));
    });

    it('should match an enabled form-associated custom element', () => {
      fixture.innerHTML =
        '<color-contrast-form-associated id="target">Name</color-contrast-form-associated>';
      const target = fixture.querySelector('#target');
      axe.testUtils.flatTreeSetup(fixture);
      assert.isTrue(rule.matches(target, axe.utils.getNodeFromTree(target)));
    });

    it('should match a disabled custom element that is not form-associated', () => {
      fixture.innerHTML =
        '<color-contrast-custom id="target" disabled>Name</color-contrast-custom>';
      const target = fixture.querySelector('#target');
      axe.testUtils.flatTreeSetup(fixture);
      assert.isTrue(rule.matches(target, axe.utils.getNodeFromTree(target)));
    });

    it("should not match a disabled form-associated custom element's implicit label", () => {
      fixture.innerHTML =
        '<label id="target" style="color:#ccc">Name <color-contrast-form-associated disabled></color-contrast-form-associated></label>';
      const target = fixture.querySelector('#target');
      axe.testUtils.flatTreeSetup(fixture);
      assert.isFalse(rule.matches(target, axe.utils.getNodeFromTree(target)));
    });

    it("should match an enabled form-associated custom element's implicit label", () => {
      fixture.innerHTML =
        '<label id="target" style="color:#ccc">Name <color-contrast-form-associated></color-contrast-form-associated></label>';
      const target = fixture.querySelector('#target');
      axe.testUtils.flatTreeSetup(fixture);
      assert.isTrue(rule.matches(target, axe.utils.getNodeFromTree(target)));
    });

    it('should match an implicit label when an enabled form-associated custom element precedes a disabled input', () => {
      fixture.innerHTML = html`
        <label id="target" style="color: #ccc">
          Name
          <color-contrast-form-associated></color-contrast-form-associated>
          <input disabled />
        </label>
      `;
      const target = fixture.querySelector('#target');
      axe.testUtils.flatTreeSetup(fixture);
      assert.isTrue(rule.matches(target, axe.utils.getNodeFromTree(target)));
    });

    it("should not match a disabled form-associated custom element's explicit label", () => {
      fixture.innerHTML =
        '<label id="target" for="control" style="color:#ccc">Name</label><color-contrast-form-associated id="control" disabled></color-contrast-form-associated>';
      const target = fixture.querySelector('#target');
      axe.testUtils.flatTreeSetup(fixture);
      assert.isFalse(rule.matches(target, axe.utils.getNodeFromTree(target)));
    });

    it('should not match an input inside a disabled form-associated custom element', () => {
      fixture.innerHTML =
        '<color-contrast-form-associated-input disabled></color-contrast-form-associated-input>';
      const target = fixture
        .querySelector('color-contrast-form-associated-input')
        .shadowRoot.querySelector('#shadow-input');
      axe.testUtils.flatTreeSetup(fixture);
      assert.isFalse(rule.matches(target, axe.utils.getNodeFromTree(target)));
    });
  });

  describe('text hidden inside a visible element', () => {
    function matchesTarget(content) {
      fixture.innerHTML = content;
      const target = fixture.querySelector('#target');
      axe.testUtils.flatTreeSetup(fixture);
      return rule.matches(target, axe.utils.getNodeFromTree(target));
    }

    it('should not match text directly in a closed details', () => {
      assert.isFalse(
        matchesTarget('<details id="target">Hello world</details>')
      );
    });

    (CSS.supports('selector(::details-content)') ? it : xit)(
      'should match text in a closed details that CSS forces open',
      () => {
        ['content-visibility: visible', 'display: contents'].forEach(style => {
          const actual = matchesTarget(`
            <style>#target::details-content { ${style} }</style>
            <details id="target">Hello world</details>
          `);
          assert.isTrue(actual, style);
        });
      }
    );

    it('should match text directly in an open details', () => {
      assert.isTrue(
        matchesTarget('<details id="target" open>Hello world</details>')
      );
    });

    it('should match the summary of a closed details', () => {
      assert.isTrue(
        matchesTarget(
          '<details><summary id="target">Hello</summary>world</details>'
        )
      );
    });

    it('should not match text directly in content-visibility: hidden', () => {
      assert.isFalse(
        matchesTarget(
          '<p id="target" style="content-visibility: hidden">Hello world</p>'
        )
      );
    });

    it('should match text in an inline element, where content-visibility does not apply', () => {
      assert.isTrue(
        matchesTarget(
          '<span id="target" style="content-visibility: hidden">Hello world</span>'
        )
      );
    });

    it('should match text in content-visibility: auto', () => {
      assert.isTrue(
        matchesTarget(
          '<p id="target" style="content-visibility: auto">Hello world</p>'
        )
      );
    });
  });

  describe('with font icons', () => {
    before(async () => {
      const materialFont = new FontFace(
        'Material Icons',
        'url(/test/assets/MaterialIcons.woff2)'
      );
      await materialFont.load();
      document.fonts.add(materialFont);
    });

    it('is false for a single icon', () => {
      fixture.innerHTML =
        '<div id="target" style="font-family: \'Material Icons\'">delete</div>';
      const target = fixture.querySelector('#target');
      axe.testUtils.flatTreeSetup(fixture);
      assert.isFalse(rule.matches(target, axe.utils.getNodeFromTree(target)));
    });

    it('does not look for icons in the label of a disabled control', () => {
      fixture.innerHTML = html`
        <label id="target" style="font-family: 'Material Icons'">
          delete <input disabled />
        </label>
      `;
      const target = fixture.querySelector('#target');
      axe.testUtils.flatTreeSetup(fixture);
      axe._cache.set('fonts', {});
      assert.isFalse(rule.matches(target, axe.utils.getNodeFromTree(target)));
      assert.isEmpty(axe._cache.get('fonts'));
    });

    it('is false for multiple icons', () => {
      fixture.innerHTML = html`<div
        id="target"
        style="font-family: 'Material Icons'"
      >
        check star favorite
      </div>`;
      const target = fixture.querySelector('#target');
      axe.testUtils.flatTreeSetup(fixture);
      assert.isFalse(rule.matches(target, axe.utils.getNodeFromTree(target)));
    });
  });
});
