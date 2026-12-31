describe('color.getForegroundColor', () => {
  const html = axe.testUtils.html;
  const { getForegroundColor, Color } = axe.commons.color;
  const { queryFixture, queryShadowFixture } = axe.testUtils;

  function assertSameColor(actual, expected, margin = 0) {
    assert.closeTo(actual.red, expected.red, margin);
    assert.closeTo(actual.green, expected.green, margin);
    assert.closeTo(actual.blue, expected.blue, margin);
    // RGB values are 0-255, alpha is 0-1, so divide margin by 255
    assert.closeTo(actual.alpha, expected.alpha, margin / 255);
  }

  beforeEach(() => {
    // This normalizes the default mocha behavior of setting a different background
    // based on prefers-color-scheme settings.
    document.body.style.background = '#fff';
  });

  afterEach(() => {
    axe.commons.color.incompleteData.clear();
    document.body.scrollTop = 0;
  });

  it('returns the CSS color property', () => {
    const target = queryFixture(
      '<div id="target" style="color: rgb(0 0 128)">Hello World</div>'
    ).actualNode;
    const fgColor = getForegroundColor(target);
    assertSameColor(fgColor, new Color(0, 0, 128));
  });

  describe('with filter: brightness()', () => {
    it('applies the brightness of the element', () => {
      const target = queryFixture(
        '<div id="target" style="color: rgb(241 241 241); filter: brightness(0%)">Hello World</div>'
      ).actualNode;
      const fgColor = getForegroundColor(target);
      assertSameColor(fgColor, new Color(0, 0, 0));
    });

    it('applies the brightness of an ancestor stacking context', () => {
      const target = queryFixture(html`
        <div style="filter: brightness(0.5)">
          <p id="target" style="color: rgb(200 100 20)">Hello World</p>
        </div>
      `).actualNode;
      const fgColor = getForegroundColor(target);
      assertSameColor(fgColor, new Color(100, 50, 10), 1);
    });

    it('multiplies nested brightness filters and clamps the result', () => {
      const target = queryFixture(html`
        <div style="filter: brightness(2)">
          <p
            id="target"
            style="color: rgb(20 100 200); filter: brightness(200%)"
          >
            Hello World
          </p>
        </div>
      `).actualNode;
      const fgColor = getForegroundColor(target);
      assertSameColor(fgColor, new Color(80, 255, 255), 1);
    });

    it('clamps between brightness functions of the same element', () => {
      const target = queryFixture(
        '<div id="target" style="color: rgb(200 136 102); filter: brightness(2) brightness(0.5)">Hello World</div>'
      ).actualNode;
      const fgColor = getForegroundColor(target);
      assertSameColor(fgColor, new Color(128, 128, 102), 1);
    });

    it('applies brightness before the opacity of the same element', () => {
      const target = queryFixture(html`
        <div style="background-color: rgb(0 0 0)">
          <p
            id="target"
            style="color: rgb(100 100 100); filter: brightness(2); opacity: 0.5"
          >
            Hello World
          </p>
        </div>
      `).actualNode;
      const fgColor = getForegroundColor(target);
      assertSameColor(fgColor, new Color(100, 100, 100), 1);
    });

    it('ignores filters that use other functions', () => {
      const target = queryFixture(
        '<div id="target" style="color: rgb(0 0 128); filter: brightness(0) blur(1px)">Hello World</div>'
      ).actualNode;
      const fgColor = getForegroundColor(target);
      assertSameColor(fgColor, new Color(0, 0, 128));
    });
  });

  it('returns the CSS color from inside of Shadow DOM', () => {
    const target = queryShadowFixture(
      '<div id="shadow" style="height: 40px; width: 30px; background-color: red;"></div>',
      '<div id="target" style="height:20px; width:15px; color:rgb(0 0 128); background-color:green;">Hello World</div>'
    ).actualNode;

    const fgColor = getForegroundColor(target);
    assertSameColor(fgColor, new Color(0, 0, 128));
  });

  it('returns null if containing parent has a background image and is non-opaque', () => {
    const target = queryFixture(html`
      <div
        style="height: 40px; width: 30px;
      background-color: #800000; background-image: url(image.png);"
      >
        <div
          id="target"
          style="height: 20px; width: 15px; color: blue; background-color: green; opacity: 0.5;"
        >
          Hello World
        </div>
      </div>
    `).actualNode;
    assert.isNull(getForegroundColor(target));
    assert.equal(axe.commons.color.incompleteData.get('fgColor'), 'bgImage');
  });

  it('returns `-webkit-text-fill-color` over `color`', () => {
    const target = queryFixture(
      '<div id="target" style="-webkit-text-fill-color: rgb(0 0 255); color: rgb(0 0 128)">Hello World</div>'
    ).actualNode;
    const fgColor = getForegroundColor(target);
    assertSameColor(fgColor, new Color(0, 0, 255));
  });

  describe('with forced colors', () => {
    beforeEach(() => {
      sinon
        .stub(window, 'matchMedia')
        .withArgs('(forced-colors: active)')
        .returns({ matches: true });
    });

    afterEach(() => {
      sinon.restore();
    });

    it('returns `color` over `-webkit-text-fill-color` and the text stroke', () => {
      const target = queryFixture(
        '<div id="target" style="-webkit-text-fill-color: rgb(0 0 255); -webkit-text-stroke: 0.2em #CCC; color: rgb(0 0 128)">Hello World</div>'
      ).actualNode;
      const fgColor = getForegroundColor(target);
      assertSameColor(fgColor, new Color(0, 0, 128));
    });

    it('returns `-webkit-text-fill-color` with forced-color-adjust: none', () => {
      const target = queryFixture(
        '<div id="target" style="-webkit-text-fill-color: rgb(0 0 255); color: rgb(0 0 128); forced-color-adjust: none">Hello World</div>'
      ).actualNode;
      const fgColor = getForegroundColor(target);
      assertSameColor(fgColor, new Color(0, 0, 255));
    });
  });

  describe('text-stroke', () => {
    it('ignores stroke when equal to 0', () => {
      const target = queryFixture(
        '<div style="color: rgb(0 0 128); -webkit-text-stroke: 0 #CCC" id="target">Hello World</div>'
      ).actualNode;
      const options = { textStrokeEmMin: 0 };
      const fgColor = getForegroundColor(target, null, null, options);
      assertSameColor(fgColor, new Color(0, 0, 128));
    });

    it('ignores stroke when less then the minimum', () => {
      const target = queryFixture(
        '<div style="color: rgb(0 0 128); -webkit-text-stroke: 0.1em #CCC" id="target">Hello World</div>'
      ).actualNode;
      const options = { textStrokeEmMin: 0.2 };
      const fgColor = getForegroundColor(target, null, null, options);
      assertSameColor(fgColor, new Color(0, 0, 128));
    });

    it('uses stroke color when thickness is equal to the minimum', () => {
      const target = queryFixture(
        '<div style="color: #CCC; -webkit-text-stroke: 0.2em rgb(0 0 128);" id="target">Hello World</div>'
      ).actualNode;
      const options = { textStrokeEmMin: 0.2 };
      const fgColor = getForegroundColor(target, null, null, options);
      assertSameColor(fgColor, new Color(0, 0, 128));
    });

    it('blends the stroke color with `color`', () => {
      const target = queryFixture(
        '<div style="color: rgb(0 0 55); -webkit-text-stroke: 0.2em rgb(0 0 255 / 50%);" id="target">Hello World</div>'
      ).actualNode;
      const options = { textStrokeEmMin: 0.1 };
      const fgColor = getForegroundColor(target, null, null, options);
      assertSameColor(fgColor, new Color(0, 0, 155), 0.8);
    });
  });

  describe('with transparency', () => {
    it('returns the blended color if it has alpha set', () => {
      const target = queryFixture(html`
        <div style="height: 40px; background-color: #800000;">
          <div
            id="target"
            style="height: 40px; color: rgba(0, 0, 128, 0.5);
         background-color: rgba(0, 128, 0, 0.5);"
          >
            This is my text
          </div>
        </div>
      `).actualNode;
      const fgColor = getForegroundColor(target);
      assertSameColor(fgColor, new Color(32, 32, 64), 0.8);
    });

    it('returns the blended color if it has opacity set', () => {
      const target = queryFixture(html`
        <div style="height: 40px; background-color: #800000;">
          <div
            id="target"
            style="height: 40px; color: #000080;
         background-color: green; opacity: 0.5;"
          >
            This is my text
          </div>
        </div>
      `).actualNode;
      const fgColor = getForegroundColor(target);
      assertSameColor(fgColor, new Color(64, 0, 64));
    });

    it('does not apply opacity to node background', () => {
      const target = queryFixture(
        '<div id="target" style="color: #fff; background-color: #00633D; opacity: 0.65"><span>Hello World</span></div>'
      ).actualNode;
      const fgColor = getForegroundColor(target);
      assertSameColor(fgColor, new Color(255, 255, 255));
    });

    it('combines opacity with text stroke alpha color', () => {
      const target = queryFixture(
        html`<div
          id="target"
          style="
  opacity: 0.5;
  color: transparent;
  -webkit-text-stroke: 0.05em rgb(0 255 255 / 50%);
"
        >
          Hello world
        </div>`
      ).actualNode;
      const fgColor = getForegroundColor(target);
      assertSameColor(fgColor, new Color(191, 255, 255), 0.8);
    });

    it('takes into account parent opacity tree', () => {
      const target = queryFixture(html`
        <div style="background-color: #fafafa">
          <div style="height: 40px; opacity: 0.6">
            <div id="target" style="height: 40px; color: rgba(0, 0, 0, 0.87);">
              This is my text
            </div>
          </div>
        </div>
      `).actualNode;
      const fgColor = getForegroundColor(target);
      assertSameColor(fgColor, new Color(119.5, 119.5, 119.5), 0.8);
    });

    it('takes into account entire parent opacity tree', () => {
      const target = queryFixture(html`
        <div style="background-color: #fafafa">
          <div style="height: 40px; opacity: 0.75">
            <div style="height: 40px; opacity: 0.8">
              <div
                id="target"
                style="height: 40px; color: rgba(0, 0, 0, 0.87);"
              >
                This is my text
              </div>
            </div>
          </div>
        </div>
      `).actualNode;
      const fgColor = getForegroundColor(target);
      assertSameColor(fgColor, new Color(119.5, 119.5, 119.5), 0.8);
    });
  });

  it('does not blend opaque text with its own background inside a stacking context', () => {
    const target = queryFixture(html`
      <div style="position: relative; z-index: 1">
        <button
          id="target"
          style="color: #fff; background-color: #345; opacity: 0.8"
        >
          Hello World
        </button>
      </div>
    `).actualNode;
    assertSameColor(getForegroundColor(target), new Color(255, 255, 255));
  });

  it('blends semi-transparent text with a background that fades with it', () => {
    const target = queryFixture(html`
      <div style="background-color: #000; opacity: 0.5">
        <p id="target" style="color: rgb(255 255 255 / 50%)">Hello World</p>
      </div>
    `).actualNode;
    assertSameColor(getForegroundColor(target), new Color(191, 191, 191), 1);
  });

  it('blends with the color of the browser in a dark color scheme', () => {
    document.documentElement.style.colorScheme = 'dark';
    document.body.style.background = 'none';
    const target = queryFixture(
      '<p id="target" style="color: rgb(255 255 255 / 50%)">Hello World</p>'
    ).actualNode;
    const fgColor = getForegroundColor(target);
    document.documentElement.removeAttribute('style');
    assert.isAbove(fgColor.red, 125);
    assert.isBelow(fgColor.red, 160);
  });

  describe('with filter: opacity()', () => {
    it('treats it like opacity', () => {
      const target = queryFixture(html`
        <div style="background-color: #800000;">
          <div style="filter: opacity(80%)">
            <div
              id="target"
              style="color: #000080; background-color: green; filter: opacity(0.5) opacity(150%)"
            >
              This is my text
            </div>
          </div>
        </div>
      `).actualNode;
      const fgColor = getForegroundColor(target);
      assertSameColor(fgColor, new Color(77, 0, 51), 1);
    });

    it('ignores filters that use other functions', () => {
      const target = queryFixture(
        '<div id="target" style="color: rgb(0 0 128); filter: opacity(0.5) invert(1)">Hello World</div>'
      ).actualNode;
      assertSameColor(getForegroundColor(target), new Color(0, 0, 128));
    });
  });

  describe('with mix-blend-mode', () => {
    it('blends the text with what is behind the element', () => {
      const target = queryFixture(html`
        <div style="background-color: #fff">
          <p id="target" style="color: #fff; mix-blend-mode: difference">
            Hello World
          </p>
        </div>
      `).actualNode;
      assertSameColor(getForegroundColor(target), new Color(0, 0, 0));
    });

    it('blends the text with the page background', () => {
      document.body.style.background = '#000';
      const target = queryFixture(html`
        <p
          id="target"
          style="position: absolute; top: 3000px; color: #fff; mix-blend-mode: multiply"
        >
          Hello World
        </p>
      `).actualNode;
      assertSameColor(getForegroundColor(target), new Color(0, 0, 0));
    });

    it('uses the blend mode of an ancestor', () => {
      const target = queryFixture(html`
        <div style="background-color: #36c">
          <div style="mix-blend-mode: multiply">
            <p id="target" style="color: #fd7">Hello World</p>
          </div>
        </div>
      `).actualNode;
      assertSameColor(getForegroundColor(target), new Color(51, 88, 95), 1);
    });

    it('uses every blend mode of nested elements', () => {
      const target = queryFixture(html`
        <div style="background-color: #36c">
          <div style="background-color: #432; mix-blend-mode: screen">
            <p id="target" style="color: #7a7; mix-blend-mode: difference">
              Hello World
            </p>
          </div>
        </div>
      `).actualNode;
      assertSameColor(getForegroundColor(target), new Color(92, 173, 221), 1);
    });

    it('does not blend with anything outside an isolated ancestor', () => {
      const target = queryFixture(html`
        <div style="background-color: #36c">
          <div style="isolation: isolate">
            <p id="target" style="color: #777; mix-blend-mode: difference">
              Hello World
            </p>
          </div>
        </div>
      `).actualNode;
      assertSameColor(getForegroundColor(target), new Color(119, 119, 119));
    });

    it('applies opacity to the blended text', () => {
      const target = queryFixture(html`
        <div style="background-color: #36c">
          <p
            id="target"
            style="color: #fd7; mix-blend-mode: difference; opacity: 0.6"
          >
            Hello World
          </p>
        </div>
      `).actualNode;
      assertSameColor(getForegroundColor(target), new Color(143, 112, 133), 1);
    });

    it('blends semi-transparent text with the background of the element first', () => {
      const target = queryFixture(html`
        <div style="background-color: #36c">
          <p
            id="target"
            style="color: rgb(255 255 0 / 50%); background-color: #a40; mix-blend-mode: difference"
          >
            Hello World
          </p>
        </div>
      `).actualNode;
      assertSameColor(getForegroundColor(target), new Color(162, 60, 204), 1);
    });

    it('uses the blend mode of a layer behind semi-transparent text', () => {
      const target = queryFixture(html`
        <div style="position: relative; background-color: #4080c0">
          <div
            style="position: absolute; inset: 0; background-color: #c0c0c0; mix-blend-mode: multiply"
          ></div>
          <p
            id="target"
            style="position: relative; color: rgb(255 255 0 / 50%)"
          >
            Hello World
          </p>
        </div>
      `).actualNode;
      assertSameColor(getForegroundColor(target), new Color(152, 176, 72), 1);
    });

    it('uses the blend mode of a layer behind text with opacity', () => {
      const target = queryFixture(html`
        <div style="position: relative; background-color: #4080c0">
          <div
            style="position: absolute; inset: 0; background-color: #c0c0c0; mix-blend-mode: multiply"
          ></div>
          <p
            id="target"
            style="position: relative; color: #f0c080; opacity: 0.5"
          >
            Hello World
          </p>
        </div>
      `).actualNode;
      assertSameColor(getForegroundColor(target), new Color(144, 144, 136), 1);
    });

    it('does not use the blend mode of a layer for text in the same group', () => {
      const target = queryFixture(html`
        <div
          style="position: relative; background-color: #4080c0; opacity: 0.9"
        >
          <div
            style="position: absolute; inset: 0; background-color: #c0c0c0; mix-blend-mode: multiply"
          ></div>
          <p
            id="target"
            style="position: relative; color: rgb(255 255 0 / 50%)"
          >
            Hello World
          </p>
        </div>
      `).actualNode;
      assertSameColor(getForegroundColor(target), new Color(162, 184, 91), 1);
    });

    it('returns the same color every time', () => {
      const target = queryFixture(html`
        <div style="position: relative; background-color: #36c">
          <div
            style="position: absolute; inset: 0; background-color: #000; opacity: 0.5"
          ></div>
          <p
            id="target"
            style="position: relative; color: #fd7; mix-blend-mode: difference"
          >
            Hello World
          </p>
        </div>
      `).actualNode;
      const expected = new Color(229, 170, 17);
      assertSameColor(getForegroundColor(target), expected, 1);
      assertSameColor(getForegroundColor(target), expected, 1);
    });
  });

  describe('test-shadow', () => {
    it('returns text shadow color if foreground is transparent', () => {
      const target = queryFixture(
        html`<div style="height: 40px; width: 120px; background-color: white;">
          <div
            id="target"
            style="height: 20px; width: 120px; color: rgba(0,0,0,0); text-shadow: 0 0 0 rgba(32, 32, 64, 1)"
          >
            This is my text
          </div>
        </div>`
      ).actualNode;
      const fgColor = getForegroundColor(target);
      assertSameColor(fgColor, new Color(32, 32, 64));
    });

    it('returns a mix of colors if there is a shadow, foreground with alpha < 1, and background color', () => {
      const target = queryFixture(
        html`<div style="height: 40px; width: 120px; background-color: white;">
          <div
            id="target"
            style="height: 20px; width: 120px; color: rgba(128, 0, 0, .5); text-shadow: 0 0 0 rgba(32, 32, 64, 1)"
          >
            This is my text
          </div>
        </div>`
      ).actualNode;

      const actual = getForegroundColor(target);
      const shadowExpected = new Color(32, 32, 64, 1);
      assert.notEqual(actual.red, shadowExpected.red);
      assert.notEqual(actual.green, shadowExpected.green);
      assert.notEqual(actual.blue, shadowExpected.blue);

      const bgExpected = new Color(255, 255, 255, 1);
      assert.notEqual(actual.red, bgExpected.red);
      assert.notEqual(actual.green, bgExpected.green);
      assert.notEqual(actual.blue, bgExpected.blue);

      const fgExpected = new Color(128, 0, 0, 0.5);
      assert.notEqual(actual.red, fgExpected.red);
      assert.notEqual(actual.green, fgExpected.green);
      assert.notEqual(actual.blue, fgExpected.blue);
    });

    it('applies opacity to text-shadow', () => {
      const target = queryFixture(
        html`<div
          id="target"
          style="
    color: transparent;
    opacity: 0.5;
    text-shadow: 0 0 0 rgb(0 255 255 / 50%)
  "
        >
          Hello world
        </div>`
      ).actualNode;
      const fgColor = getForegroundColor(target);
      assertSameColor(fgColor, new Color(191, 255, 255), 0.8);
    });
  });

  it('returns the fill of SVG text, not its color property', () => {
    const target = queryFixture(
      '<svg width="200" height="50">' +
        '<text id="target" x="10" y="30" fill="rgb(148 148 148)">Hello</text>' +
        '</svg>'
    ).actualNode;
    const fgColor = getForegroundColor(target);
    assertSameColor(fgColor, new Color(148, 148, 148));
  });

  it('returns the fill of an SVG tspan', () => {
    queryFixture(
      '<svg width="200" height="50">' +
        '<text id="target" x="10" y="30" fill="rgb(255 255 255)">' +
        '<tspan id="span" fill="rgb(0 0 128)">Hello</tspan>' +
        '</text>' +
        '</svg>'
    );
    const fgColor = getForegroundColor(document.getElementById('span'));
    assertSameColor(fgColor, new Color(0, 0, 128));
  });

  it('blends a semi-transparent SVG fill with the background', () => {
    const target = queryFixture(
      '<svg width="200" height="50" style="background-color: rgb(0 0 0)">' +
        '<text id="target" x="10" y="30" fill="rgba(255, 255, 255, 0.5)">Hello</text>' +
        '</svg>'
    ).actualNode;
    const fgColor = getForegroundColor(target);
    assertSameColor(fgColor, new Color(128, 128, 128), 1);
  });

  it('does not read fill for HTML elements', () => {
    const target = queryFixture(
      '<div id="target" style="fill: rgb(255 0 0); color: rgb(0 0 128)">Hello</div>'
    ).actualNode;
    const fgColor = getForegroundColor(target);
    assertSameColor(fgColor, new Color(0, 0, 128));
  });

  describe('color of the browser', () => {
    const root = document.documentElement;
    let animate;

    beforeEach(() => {
      root.style.colorScheme = 'dark';
      animate = sinon.spy(root, 'animate');
    });

    afterEach(() => {
      animate.restore();
      root.removeAttribute('style');
      document.body.removeAttribute('style');
    });

    [
      ['on a plain background', ''],
      ['in a stacking context', 'position: relative; z-index: 1;'],
      ['with opacity', 'opacity: 0.5;'],
      ['with a blend mode', 'mix-blend-mode: multiply;']
    ].forEach(([name, style]) => {
      it(`is not read for opaque text ${name}`, () => {
        const target = queryFixture(
          `<div style="background: rgb(255 255 255)"><div id="target" style="color: rgb(0 0 128); ${style}">Hello</div></div>`
        ).actualNode;
        assert.equal(getForegroundColor(target).alpha, 1);
        sinon.assert.notCalled(animate);
      });
    });

    it('is mixed with semi-transparent text on a page without a background', () => {
      document.body.style.background = 'none';
      const target = queryFixture(
        '<div id="target" style="color: rgb(255 255 255 / 50%)">Hello</div>'
      ).actualNode;
      const fgColor = getForegroundColor(target);
      sinon.assert.called(animate);
      assert.isAbove(fgColor.red, 125);
      assert.isBelow(fgColor.red, 160);
    });
  });
});
