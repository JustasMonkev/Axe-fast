describe('color.getBackgroundColor', () => {
  const html = axe.testUtils.html;

  const fixture = document.getElementById('fixture');

  const shadowSupported = axe.testUtils.shadowSupport.v1;

  /**
   * Assert that two Colors are close-to-equal.
   * @param {axe.commons.color.Color[]} actual
   * @param {axe.commons.color.Color[]} expected
   * @param {number} threshold How much each RGB value may differ by
   * @param {number} alphaThreshold How much the alpha channel may differ by
   */
  function assertColorsClose(
    actual,
    expected,
    threshold = 0.5,
    alphaThreshold = 0.1
  ) {
    assert.closeTo(actual.red, expected.red, threshold, 'red');
    assert.closeTo(actual.green, expected.green, threshold, 'green');
    assert.closeTo(actual.blue, expected.blue, threshold, 'blue');
    assert.closeTo(actual.alpha, expected.alpha, alphaThreshold, 'alpha');
  }

  beforeEach(() => {
    // This normalizes the default mocha behavior of setting a different background
    // based on prefers-color-scheme settings.
    document.body.style.background = '#fff';
    document.documentElement.style.background = 'unset';
  });

  afterEach(() => {
    axe.commons.color.incompleteData.clear();
    axe._tree = undefined;
  });

  it('should return the blended color if it has no background set', () => {
    fixture.innerHTML = html`
      <div
        id="parent"
        style="height: 40px; width: 30px; background-color: #800000;"
      >
        <div id="target" style="height: 20px; width: 15px;"></div>
      </div>
    `;
    const target = fixture.querySelector('#target');
    const parent = fixture.querySelector('#parent');
    const bgNodes = [];
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(target, bgNodes);
    const expected = new axe.commons.color.Color(128, 0, 0, 1);
    assertColorsClose(actual, expected);
    assert.deepEqual(bgNodes, [parent]);
  });

  it('should return the background color when body has a negative z-index', () => {
    const origBodyStyle = document.body.style.cssText;
    document.body.style.position = 'relative';
    document.body.style.zIndex = '-1';
    try {
      fixture.innerHTML = html`<div id="target">Hello World</div>`;
      const target = fixture.querySelector('#target');
      axe.testUtils.flatTreeSetup(document.documentElement);
      const actual = axe.commons.color.getBackgroundColor(target, []);
      assertColorsClose(actual, new axe.commons.color.Color(255, 255, 255, 1));
    } finally {
      document.body.style.cssText = origBodyStyle;
    }
  });

  it('should apply a brightness filter to the background', () => {
    fixture.innerHTML = html`
      <div style="background-color: rgb(200 100 20); filter: brightness(0.5)">
        <p id="target">Hello World</p>
      </div>
    `;
    const target = fixture.querySelector('#target');
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(target, []);
    assertColorsClose(actual, new axe.commons.color.Color(100, 50, 10, 1), 1);
  });

  it('should not apply a brightness filter to the background behind the element', () => {
    fixture.innerHTML = html`
      <div style="background-color: rgb(200 100 20)">
        <p id="target" style="filter: brightness(0.5)">Hello World</p>
      </div>
    `;
    const target = fixture.querySelector('#target');
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(target, []);
    assertColorsClose(actual, new axe.commons.color.Color(200, 100, 20, 1), 1);
  });

  it('should return the blended color if it is transparent and positioned', () => {
    fixture.innerHTML = html`
      <div
        style="position: absolute; top: 0px; left: 0px; height: 100px; 
      width: 90px; background-color: #000080;"
      >
        <div
          id="pos"
          style="position: absolute; top: 50px; left: 40px; height: 40px; 
      width: 30px; background-color: #800000;"
        ></div>
        <div
          id="parent"
          style="position: absolute; top: 0px; left: 0px; height: 40px; 
      width: 30px; background-color: #ffffff"
        >
          <div
            id="target"
            style="position: absolute; top: 60px; left: 45px; height: 20px; 
      width: 15px; background-color: rgba(0, 128, 0, 0.5);"
          ></div>
        </div>
      </div>
    `;
    const target = fixture.querySelector('#target');
    const pos = fixture.querySelector('#pos');
    const bgNodes = [];
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(target, bgNodes);
    const expected = new axe.commons.color.Color(64, 64, 0, 1);
    assertColorsClose(actual, expected);
    assert.deepEqual(bgNodes, [target, pos]);
  });

  it('should do alpha blending from the back forward', () => {
    fixture.innerHTML = html`
      <div
        id="under"
        style="height: 20px; width: 15px; background-color: #800000;"
      >
        <div
          id="transparent"
          style="height: 20px; width: 15px; background-color: rgba(0, 0, 0, 0);"
        >
          <div
            id="target"
            style="height: 20px; width: 15px; background-color: rgba(0, 128, 0, 0.5);"
          ></div>
        </div>
      </div>
    `;
    const target = fixture.querySelector('#target');
    const under = fixture.querySelector('#under');
    const bgNodes = [];
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(target, bgNodes);
    const expected = new axe.commons.color.Color(64, 64, 0, 1);
    assertColorsClose(actual, expected);
    assert.deepEqual(bgNodes, [target, under]);
  });

  it('should only look at what is underneath original element when blended and positioned', () => {
    fixture.innerHTML = html`
      <div
        style="position: absolute; top: 0px; left: 0px; height: 100px; 
      width: 90px; background-color: #000080;"
      >
        <div
          id="under"
          style="position: absolute; top: 50px; left: 40px; height: 40px; 
      width: 30px; background-color: #800000;"
        ></div>
        <div
          id="pos"
          style="position: absolute; top: 0px; left: 0px; height: 90px; 
      width: 70px; background-color: rgba(0, 0, 0, 0);"
        ></div>
        <div
          id="parent"
          style="position: absolute; top: 0px; left: 0px; height: 40px; 
      width: 30px; background-color: #ffffff"
        >
          <div
            id="target"
            style="position: absolute; top: 60px; left: 45px; height: 20px; 
      width: 15px; background-color: rgba(0, 128, 0, 0.5);"
          ></div>
        </div>
      </div>
    `;
    const target = fixture.querySelector('#target');
    const under = fixture.querySelector('#under');
    const bgNodes = [];
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(target, bgNodes);
    const expected = new axe.commons.color.Color(64, 64, 0, 1);
    assertColorsClose(actual, expected);
    assert.deepEqual(bgNodes, [target, under]);
  });

  it('should return the proper blended color if it has alpha set', () => {
    fixture.innerHTML = html`
      <div
        id="parent"
        style="height: 40px; width: 30px; background-color: #800000;"
      >
        <div
          id="target"
          style="height: 20px; width: 15px; background-color: rgba(0, 128, 0, 0.5);"
        ></div>
      </div>
    `;
    const target = fixture.querySelector('#target');
    const parent = fixture.querySelector('#parent');
    const bgNodes = [];
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(target, bgNodes);
    const expected = new axe.commons.color.Color(64, 64, 0, 1);
    assertColorsClose(actual, expected);
    assert.deepEqual(bgNodes, [target, parent]);
  });

  it('should return the blended color if it has opacity set', () => {
    fixture.innerHTML = html`
      <div
        id="parent"
        style="height: 40px; width: 30px; background-color: #800000;"
      >
        <div
          id="target"
          style="height: 20px; width: 15px; opacity: 0.5; background-color: green;"
        ></div>
      </div>
    `;
    const target = fixture.querySelector('#target');
    const parent = fixture.querySelector('#parent');
    const bgNodes = [];
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(target, bgNodes);
    const expected = new axe.commons.color.Color(64, 64, 0, 1);
    assert.deepEqual(actual, expected);
    assert.deepEqual(bgNodes, [target, parent]);
  });

  it('should apply opacity after blending', () => {
    fixture.innerHTML = html` <div
      id="parent"
      style="height: 40px; width: 30px; background-color: rgba(128,0,0,1); opacity: 0.8;"
    >
      <div
        id="target"
        style="height: 20px; width: 15px; background-color: rgba(0,255,0,0.5);"
      ></div>
    </div>`;
    const target = fixture.querySelector('#target');
    const bgNodes = [];
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(target, bgNodes);
    const expected = new axe.commons.color.Color(102, 153, 51, 1);
    assert.deepEqual(actual, expected);
  });

  it('should apply opacity from an ancestor not in the element stack', () => {
    fixture.innerHTML = html` <div style="opacity: 0.8;">
      <div
        id="parent"
        style="position: absolute; height: 40px; width: 30px; background-color: rgba(128,0,0,1);"
      >
        <div
          id="target"
          style="height: 20px; width: 15px; background-color: rgba(0,255,0,0.5);"
        ></div>
      </div>
    </div>`;
    const target = fixture.querySelector('#target');
    const bgNodes = [];
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(target, bgNodes);
    const expected = new axe.commons.color.Color(102, 153, 51, 1);
    assert.deepEqual(actual, expected);
  });

  it('should return null if containing parent has a background image and is non-opaque', () => {
    fixture.innerHTML = html`
      <div
        id="parent"
        style="height: 40px; width: 30px;
      background-color: #800000; background-image: url(image.png);"
      >
        <div
          id="target"
          style="height: 20px; width: 15px; background-color: green; opacity: 0.5;"
        ></div>
      </div>
    `;
    const target = fixture.querySelector('#target');
    const parent = fixture.querySelector('#parent');
    const bgNodes = [];
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(target, bgNodes);
    assert.isNull(actual);
    assert.deepEqual(bgNodes, [target, parent]);
    assert.equal(axe.commons.color.incompleteData.get('bgColor'), 'bgImage');
  });

  it('should return body color if transparency goes all the way up to document', () => {
    fixture.innerHTML = '<div id="target" style="height: 10px; width: 30px;">';
    const target = fixture.querySelector('#target');
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(target);
    const expected = new axe.commons.color.Color(255, 255, 255, 1);
    assert.deepEqual(actual, expected);
  });

  it('should return null if there is a background image', () => {
    fixture.innerHTML = html`
      <div style="height: 40px; width: 30px; background-color: #800000;">
        <div
          id="target"
          style="height: 20px; width: 15px; background-color: green; background-image: url(image.png);"
        ></div>
      </div>
    `;
    const target = fixture.querySelector('#target');
    const bgNodes = [];
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(target, bgNodes);
    assert.isNull(actual);
    assert.deepEqual(bgNodes, [target]);
    assert.equal(axe.commons.color.incompleteData.get('bgColor'), 'bgImage');
  });

  it('should treat filter: opacity() like opacity', () => {
    fixture.innerHTML = html`
      <div style="background-color: #36c">
        <p id="target" style="background-color: #fff; filter: opacity(0.5)">
          Hello World
        </p>
      </div>
    `;
    const target = fixture.querySelector('#target');
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(target, []);
    assertColorsClose(actual, new axe.commons.color.Color(153, 179, 230, 1), 1);
  });

  it('should look for images behind a background with filter: opacity()', () => {
    fixture.innerHTML = html`
      <div style="background: linear-gradient(red, blue)">
        <p id="target" style="background-color: #fff; filter: opacity(0.5)">
          Hello World
        </p>
      </div>
    `;
    const target = fixture.querySelector('#target');
    axe.testUtils.flatTreeSetup(fixture);
    assert.isNull(axe.commons.color.getBackgroundColor(target, []));
    assert.equal(axe.commons.color.incompleteData.get('bgColor'), 'bgGradient');
  });

  it('should return null if the background uses mask-image', () => {
    fixture.innerHTML = html`
      <div
        id="parent"
        style="position: relative; height: 40px; width: 300px; background-color: #262626;"
      >
        <div
          id="stripe"
          style="position: absolute; inset: 0; background-color: #2fb344;
          mask-image: linear-gradient(to right, #000 3px, transparent 3px);
          -webkit-mask-image: linear-gradient(to right, #000 3px, transparent 3px);"
        ></div>
        <p id="target" style="position: relative; margin: 0; color: #e5e5e5;">
          Service is operational.
        </p>
      </div>
    `;
    const target = fixture.querySelector('#target');
    const stripe = fixture.querySelector('#stripe');
    const bgNodes = [];
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(target, bgNodes);
    assert.isNull(actual);
    assert.deepEqual(bgNodes, [stripe]);
    assert.equal(axe.commons.color.incompleteData.get('bgColor'), 'bgMask');
  });

  it('should return null if an ancestor of the background uses mask-image', () => {
    fixture.innerHTML = html`
      <div style="position: relative; background-color: #262626;">
        <div
          style="position: absolute; inset: 0;
          mask-image: linear-gradient(to right, #000 3px, transparent 3px);
          -webkit-mask-image: linear-gradient(to right, #000 3px, transparent 3px);"
        >
          <div
            id="stripe"
            style="height: 100%; background-color: #2fb344;"
          ></div>
        </div>
        <p id="target" style="position: relative; margin: 0; color: #e5e5e5;">
          Service is operational.
        </p>
      </div>
    `;
    const target = fixture.querySelector('#target');
    const stripe = fixture.querySelector('#stripe');
    const bgNodes = [];
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(target, bgNodes);
    assert.isNull(actual);
    assert.deepEqual(bgNodes, [stripe]);
    assert.equal(axe.commons.color.incompleteData.get('bgColor'), 'bgMask');
  });

  it('should ignore mask-image on elements that contain the text', () => {
    fixture.innerHTML = html`
      <div
        style="background-color: #262626;
        mask-image: linear-gradient(#000 80%, transparent);
        -webkit-mask-image: linear-gradient(#000 80%, transparent);"
      >
        <p id="target" style="color: #e5e5e5;">Hello</p>
      </div>
    `;
    const target = fixture.querySelector('#target');
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(target);
    assert.deepEqual(actual, new axe.commons.color.Color(38, 38, 38, 1));
  });

  it('should ignore mask-image on elements without a background', () => {
    fixture.innerHTML = html`
      <div style="height: 40px; width: 300px; background-color: #262626;">
        <div
          id="target"
          style="color: #e5e5e5;
          mask-image: linear-gradient(#000, #000);
          -webkit-mask-image: linear-gradient(#000, #000);"
        >
          Hello
        </div>
      </div>
    `;
    const target = fixture.querySelector('#target');
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(target);
    assert.deepEqual(actual, new axe.commons.color.Color(38, 38, 38, 1));
  });

  it('should return null if something non-opaque is obscuring it', () => {
    fixture.innerHTML = html`
      <div style="width:100%; height: 100px; background: #000"></div>
      <div
        id="target"
        style="position: relative; top: -50px; z-index:-1;color:#fff;"
      >
        Hello
      </div>
    `;
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(
      document.getElementById('target'),
      []
    );
    assert.equal(axe.commons.color.incompleteData.get('bgColor'), 'bgOverlap');
    assert.isNull(actual);
  });

  describe('with an element that paints nothing above the target', () => {
    function getColorUnder(overlay) {
      fixture.innerHTML = html`
        <div style="position: relative; width: 200px; background: #000">
          <div id="target">foo</div>
          ${overlay}
        </div>
      `;
      axe.testUtils.flatTreeSetup(fixture);
      return axe.commons.color.getBackgroundColor(
        fixture.querySelector('#target'),
        []
      );
    }

    ['div', 'span', 'a'].forEach(nodeName => {
      it(`returns the background color below an empty ${nodeName}`, () => {
        const actual = getColorUnder(
          `<${nodeName} style="position: absolute; inset: 0"></${nodeName}>`
        );
        assertColorsClose(actual, new axe.commons.color.Color(0, 0, 0, 1));
      });
    });

    it('returns null when the element has a shadow root', () => {
      fixture.innerHTML = html`
        <div style="position: relative; width: 200px; background: #000">
          <div id="target">foo</div>
          <div id="host" style="position: absolute; inset: 0"></div>
        </div>
      `;
      const host = fixture.querySelector('#host');
      host.attachShadow({ mode: 'open' }).innerHTML = '<br />';
      axe.testUtils.flatTreeSetup(fixture);
      const actual = axe.commons.color.getBackgroundColor(
        fixture.querySelector('#target'),
        []
      );
      assert.isNull(actual);
      assert.equal(
        axe.commons.color.incompleteData.get('bgColor'),
        'bgOverlap'
      );
    });
  });

  it('should return null if something non-opaque is obscuring it, scrolled out of view', () => {
    fixture.innerHTML = html`
      <div style="height: 1em; overflow: auto; position: relative;">
        <div
          style="background: rgba(0, 255, 255, 0.7); 
          margin-bottom: -1em; height: 1em; position:relative;"
        ></div>
        <div id="target">foo</div>
      </div>
    `;
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(
      document.getElementById('target')
    );
    assert.equal(axe.commons.color.incompleteData.get('bgColor'), 'bgOverlap');
    assert.isNull(actual);
  });

  it('should return an actual if something opaque is obscuring it', () => {
    fixture.innerHTML = html`
      <div
        style="width:100%; height: 100px; background: rgba(0, 0, 0, 0.5)"
      ></div>
      <div
        id="target"
        style="position: relative; top: -50px; z-index:-1;color:#fff;"
      >
        Hello
      </div>
    `;
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(
      document.getElementById('target'),
      []
    );
    assert.equal(axe.commons.color.incompleteData.get('bgColor'), 'bgOverlap');
    assert.isNull(actual);
  });

  it('should return the bgcolor if it is solid', () => {
    fixture.innerHTML = html`
      <div style="height: 40px; width: 30px; background-color: red;">
        <div
          id="target"
          style="height: 20px; width: 15px; background-color: green;"
        ></div>
      </div>
    `;
    const target = fixture.querySelector('#target');
    const bgNodes = [];
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(target, bgNodes);
    const expected = new axe.commons.color.Color(0, 128, 0, 1);
    assert.deepEqual(actual, expected);
    assert.deepEqual(bgNodes, [target]);
  });

  it('should return a bgcolor for a multiline inline element fully covering the background', () => {
    fixture.innerHTML = html`
      <div style="position:relative;">
        <div
          style="background-color:rgba(0,0,0,1);position:absolute;width:300px;height:200px;"
        ></div>
        <p style="position: relative;z-index:1;">
          Text oh heyyyy <a href="#" id="target">and here's <br />a link</a>
        </p>
      </div>
    `;
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(
      document.getElementById('target'),
      []
    );
    assert.isNotNull(actual);
    assert.equal(Math.round(actual.blue), 0);
    assert.equal(Math.round(actual.red), 0);
    assert.equal(Math.round(actual.green), 0);
  });

  it('should return null if a multiline inline element does not fully cover background', () => {
    fixture.innerHTML = html`
      <div style="position:relative;">
        <div
          style="background-color:rgba(0,0,0,1);position:absolute;width:300px;height:20px;"
        ></div>
        <p style="position: relative;z-index:1;">
          Text oh heyyyy <a href="#" id="target">and here's <br />a link</a>
        </p>
      </div>
    `;
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(
      document.getElementById('target'),
      []
    );
    assert.isNull(actual);
    assert.equal(
      axe.commons.color.incompleteData.get('bgColor'),
      'elmPartiallyObscuring'
    );
  });

  describe('with multiline text over different elements', () => {
    function setup(footerStyle) {
      fixture.innerHTML = html`
        <div style="position: relative; display: flex; width: 400px">
          <div style="width: 200px; height: 100px; background: #f00"></div>
          <div style="width: 200px; height: 100px; background: #fff"></div>
          <div
            id="footer"
            style="position: absolute; top: 0; left: 0; width: 400px; ${footerStyle}"
          >
            <p style="margin: 0; color: #fff">
              <span style="display: inline-block; width: 250px"></span
              ><span id="target">abc<br />abc</span>
            </p>
          </div>
        </div>
      `;
      axe.testUtils.flatTreeSetup(fixture);
      return document.getElementById('target');
    }

    it('returns the color of an opaque element that covers every line', () => {
      const target = setup('background: #000');
      const bgNodes = [];
      const actual = axe.commons.color.getBackgroundColor(target, bgNodes);
      assert.isNotNull(actual);
      assertColorsClose(actual, new axe.commons.color.Color(0, 0, 0, 1));
      assert.include(bgNodes, document.getElementById('footer'));
    });

    it('returns null when the covering element has a semi-transparent background', () => {
      const target = setup('background: rgba(0, 0, 0, 0.5)');
      const actual = axe.commons.color.getBackgroundColor(target, []);
      assert.isNull(actual);
      assert.equal(
        axe.commons.color.incompleteData.get('bgColor'),
        'elmPartiallyObscuring'
      );
    });

    it('returns null when the covering element has opacity', () => {
      const target = setup('background: #000; opacity: 0.9');
      const actual = axe.commons.color.getBackgroundColor(target, []);
      assert.isNull(actual);
      assert.equal(
        axe.commons.color.incompleteData.get('bgColor'),
        'elmPartiallyObscuring'
      );
    });

    it('returns null when the covering element blends with what is below it', () => {
      const target = setup('background: #000; mix-blend-mode: difference');
      const actual = axe.commons.color.getBackgroundColor(target, []);
      assert.isNull(actual);
      assert.equal(
        axe.commons.color.incompleteData.get('bgColor'),
        'elmPartiallyObscuring'
      );
    });

    ['filter: opacity(0.5)', 'clip-path: inset(0 50% 0 0)'].forEach(style => {
      it(`returns null when the covering element has ${style}`, () => {
        const target = setup(`background: #000; ${style}`);
        const actual = axe.commons.color.getBackgroundColor(target, []);
        assert.isNull(actual);
        assert.equal(
          axe.commons.color.incompleteData.get('bgColor'),
          'elmPartiallyObscuring'
        );
      });
    });

    it('returns null when the covering element has a mask', () => {
      const target = setup(
        'background: #000; -webkit-mask-image: linear-gradient(#000, transparent)'
      );
      const actual = axe.commons.color.getBackgroundColor(target, []);
      assert.isNull(actual);
      assert.equal(
        axe.commons.color.incompleteData.get('bgColor'),
        'elmPartiallyObscuring'
      );
    });

    it('does not throw when a color above the opaque element cannot be parsed', () => {
      const parseString = axe.commons.color.Color.prototype.parseString;
      const stub = sinon
        .stub(axe.commons.color.Color.prototype, 'parseString')
        .callsFake(function (colorString) {
          if (colorString === 'rgba(1, 2, 3, 0.5)') {
            throw new Error('Unable to parse color');
          }
          return parseString.call(this, colorString);
        });
      try {
        const target = setup('background: #000');
        target.parentNode.style.background = 'rgba(1, 2, 3, 0.5)';
        let stack;
        assert.doesNotThrow(() => {
          stack = axe.commons.color.getBackgroundStack(target);
        });
        assert.include(stack, document.getElementById('footer'));
      } finally {
        stub.restore();
      }
    });

    it('returns null when an ancestor stacking context has opacity', () => {
      fixture.innerHTML = html`
        <div style="position: relative; display: flex; width: 400px">
          <div style="width: 200px; height: 100px; background: #f00"></div>
          <div style="width: 200px; height: 100px; background: #fff"></div>
          <div
            style="position: absolute; top: 0; left: 0; width: 400px; opacity: 0.9"
          >
            <div style="background: #000">
              <p style="margin: 0; color: #fff">
                <span style="display: inline-block; width: 250px"></span
                ><span id="target">abc<br />abc</span>
              </p>
            </div>
          </div>
        </div>
      `;
      axe.testUtils.flatTreeSetup(fixture);
      const actual = axe.commons.color.getBackgroundColor(
        document.getElementById('target'),
        []
      );
      assert.isNull(actual);
      assert.equal(
        axe.commons.color.incompleteData.get('bgColor'),
        'elmPartiallyObscuring'
      );
    });
  });

  it('should return an actual if an absolutely positioned element does not cover background', () => {
    fixture.innerHTML = html`
      <div style="background-color:black; height:20px; position:relative;">
        <div style="color:#333; position:absolute; top:21px;" id="target">
          Text
        </div>
      </div>
    `;
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(
      document.getElementById('target'),
      []
    );
    const expected = new axe.commons.color.Color(255, 255, 255);
    assertColorsClose(actual, expected);
  });

  it('should return null if an absolutely positioned element partially obsures background', () => {
    fixture.innerHTML = html`
      <div style="height:40px; position:relative;">
        <div style="background-color:black; height:20px;"></div>
        <div
          style="color:#333; position:absolute; margin-top:-11px;"
          id="target"
        >
          Text
        </div>
      </div>
    `;
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(
      document.getElementById('target'),
      []
    );
    assert.isNull(actual);
    assert.equal(
      axe.commons.color.incompleteData.get('bgColor'),
      'elmPartiallyObscured'
    );
  });

  describe('subpixel rounding of the background element', () => {
    const issueTextEdge = 732.9000244;
    const issueBgEdge = 732.9000091;

    let target;
    let parent;
    let textRect;
    beforeEach(() => {
      fixture.innerHTML = html`
        <div id="parent" style="background-color:#000;">
          <p id="target" style="color:#333; margin:0;">Text</p>
        </div>
      `;
      target = document.getElementById('target');
      parent = document.getElementById('parent');
      axe.testUtils.flatTreeSetup(fixture);
      textRect = axe.commons.dom.getVisibleChildTextRects(target)[0];
    });

    function stubParentRect({
      top = textRect.top,
      right = textRect.right,
      bottom = textRect.bottom,
      left = textRect.left
    }) {
      sinon
        .stub(parent, 'getBoundingClientRect')
        .returns(new DOMRect(left, top, right - left, bottom - top));
    }

    afterEach(() => {
      sinon.restore();
    });

    function assertNotObscured() {
      const actual = axe.commons.color.getBackgroundColor(target, []);
      assert.isNotNull(actual);
      assertColorsClose(actual, new axe.commons.color.Color(0, 0, 0, 1));
      assert.isUndefined(axe.commons.color.incompleteData.get('bgColor'));
    }

    function assertObscured() {
      const actual = axe.commons.color.getBackgroundColor(target, []);
      assert.isNull(actual);
      assert.equal(
        axe.commons.color.incompleteData.get('bgColor'),
        'elmPartiallyObscured'
      );
    }

    it('should not report elmPartiallyObscured when the text bottom exceeds the background bottom by a subpixel rounding error', () => {
      stubParentRect({
        bottom: textRect.bottom - (issueTextEdge - issueBgEdge)
      });
      assertNotObscured();
    });

    it('should not report elmPartiallyObscured when the text top exceeds the background top by a subpixel rounding error', () => {
      stubParentRect({ top: textRect.top + (issueTextEdge - issueBgEdge) });
      assertNotObscured();
    });

    it('should not report elmPartiallyObscured when the text left and right exceed the background by a subpixel rounding error', () => {
      stubParentRect({
        left: textRect.left + (issueTextEdge - issueBgEdge),
        right: textRect.right - (issueTextEdge - issueBgEdge)
      });
      assertNotObscured();
    });

    it('should report elmPartiallyObscured when the text bottom is partially outside the background', () => {
      stubParentRect({ bottom: textRect.bottom - 0.1 });
      assertObscured();
    });

    it('should report elmPartiallyObscured when the text top is partially outside the background', () => {
      stubParentRect({ top: textRect.top + 0.1 });
      assertObscured();
    });

    it('should report elmPartiallyObscured when the text is half outside the background', () => {
      stubParentRect({ bottom: textRect.top + textRect.height / 2 });
      assertObscured();
    });
  });

  describe('scrollable background elements', () => {
    const { getBackgroundColor, incompleteData } = axe.commons.color;
    const root = document.documentElement;

    function setup(content) {
      fixture.innerHTML = content;
      axe.testUtils.flatTreeSetup(fixture);
      return fixture.querySelector('#target');
    }

    afterEach(() => {
      root.removeAttribute('style');
      document.body.removeAttribute('style');
    });

    it('uses the scroll size for text inside the element', () => {
      const target = setup(html`
        <div style="height: 40px; background: #111; overflow-x: hidden">
          <div style="height: 30px"></div>
          <p id="target" style="margin: 0; line-height: 30px">Text</p>
        </div>
      `);
      assert.equal(getBackgroundColor(target, []).toHexString(), '#111111');
    });

    it('does not use the scroll size for text outside the element', () => {
      const target = setup(html`
        <div style="height: 40px; background: #111; overflow-x: hidden">
          <div style="height: 200px"></div>
        </div>
        <p
          id="target"
          style="position: relative; top: -18px; margin: 0; line-height: 30px"
        >
          Text
        </p>
      `);
      assert.isNull(getBackgroundColor(target, []));
      assert.equal(incompleteData.get('bgColor'), 'elmPartiallyObscured');
    });

    describe('when the overflow of body applies to the page', () => {
      function setupBody() {
        document.body.style =
          'height: 100px; margin: 0; background: #111; overflow-x: hidden';
        return setup(
          '<div style="height: 300px"></div><p id="target">Text</p>'
        );
      }

      it('does not use the scroll size of body with a background color on html', () => {
        root.style.background = '#fff';
        const target = setupBody();
        assert.isNull(getBackgroundColor(target, []));
        assert.equal(incompleteData.get('bgColor'), 'elmPartiallyObscured');
      });

      it('does not use the scroll size of body with a background image on html', () => {
        root.style.background = 'linear-gradient(#fff, #fff)';
        assert.isNull(getBackgroundColor(setupBody(), []));
      });

      it('uses the body color without a background on html', () => {
        const actual = getBackgroundColor(setupBody(), []);
        assert.equal(actual.toHexString(), '#111111');
      });
    });
  });

  it('should count a TR as a background element for TD', () => {
    fixture.innerHTML = html`
      <div style="background-color:#007acc;">
        <table style="width:100%">
          <tr style="background-color:#f3f3f3; height:40px;" id="parent">
            <td style="color:#007acc" id="target">Cell content</td>
          </tr>
        </table>
      </div>
    `;
    const target = fixture.querySelector('#target'),
      parent = fixture.querySelector('#parent');
    const bgNodes = [];
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(target, bgNodes);
    const expected = new axe.commons.color.Color(243, 243, 243, 1);
    assert.deepEqual(actual, expected);
    assert.deepEqual(bgNodes, [parent]);
  });

  it('should count a TR as a background element for TH', () => {
    fixture.innerHTML = html`
      <div style="background-color:#007acc;">
        <table style="width:100%">
          <tr style="background-color:#f3f3f3; height:40px;" id="parent">
            <th style="color:#007acc" id="target">Header content</th>
          </tr>
        </table>
      </div>
    `;
    const target = fixture.querySelector('#target'),
      parent = fixture.querySelector('#parent');
    const bgNodes = [];
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(target, bgNodes);
    const expected = new axe.commons.color.Color(243, 243, 243, 1);
    assert.deepEqual(actual, expected);
    assert.deepEqual(bgNodes, [parent]);
  });

  it('should count a TR as a background element for a child element', () => {
    fixture.innerHTML = html`
      <div style="background-color:#007acc;">
        <table style="width:100%">
          <tr style="background-color:#f3f3f3; height:40px;" id="parent">
            <td>
              <span style="color:#007acc" id="target">Cell content</span>
            </td>
          </tr>
        </table>
      </div>
    `;
    const target = fixture.querySelector('#target'),
      parent = fixture.querySelector('#parent');
    const bgNodes = [];
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(target, bgNodes);
    const expected = new axe.commons.color.Color(243, 243, 243, 1);
    assert.deepEqual(actual, expected);
    assert.deepEqual(bgNodes, [parent]);
  });

  it('should count a THEAD as a background element for a child element', () => {
    fixture.innerHTML = html`
      <div style="background-color:#007acc;">
        <table style="width:100%">
          <thead style="background-color:#f3f3f3; height:40px;" id="parent">
            <td>
              <span style="color:#007acc" id="target">Cell content</span>
            </td>
          </thead>
        </table>
      </div>
    `;
    const target = fixture.querySelector('#target'),
      parent = fixture.querySelector('#parent');
    const bgNodes = [];
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(target, bgNodes);
    const expected = new axe.commons.color.Color(243, 243, 243, 1);
    assert.deepEqual(actual, expected);
    assert.deepEqual(bgNodes, [parent]);
  });

  it('should count a TBODY as a background element for a child element', () => {
    fixture.innerHTML = html`
      <div style="background-color:#007acc;">
        <table style="width:100%">
          <tbody style="background-color:#f3f3f3; height:40px;" id="parent">
            <td>
              <span style="color:#007acc" id="target">Cell content</span>
            </td>
          </tbody>
        </table>
      </div>
    `;
    const target = fixture.querySelector('#target'),
      parent = fixture.querySelector('#parent');
    const bgNodes = [];
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(target, bgNodes);
    const expected = new axe.commons.color.Color(243, 243, 243, 1);
    assert.deepEqual(actual, expected);
    assert.deepEqual(bgNodes, [parent]);
  });

  it('should count a TFOOT as a background element for a child element', () => {
    fixture.innerHTML = html`
      <div style="background-color:#007acc;">
        <table style="width:100%">
          <tfoot style="background-color:#f3f3f3; height:40px;" id="parent">
            <td>
              <span style="color:#007acc" id="target">Cell content</span>
            </td>
          </tfoot>
        </table>
      </div>
    `;
    const target = fixture.querySelector('#target'),
      parent = fixture.querySelector('#parent');
    const bgNodes = [];
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(target, bgNodes);
    const expected = new axe.commons.color.Color(243, 243, 243, 1);
    assert.deepEqual(actual, expected);
    assert.deepEqual(bgNodes, [parent]);
  });

  it("should ignore TR elements that don't overlap", () => {
    fixture.innerHTML = html`
      <table style="position:relative; width:100%;">
        <tr
          style="background-color:black; height:10px; width:100%;"
          id="parent"
        >
          <td style="position:absolute; top: 14px;" id="target">Content</td>
        </tr>
      </table>
    `;
    const bgNodes = [];
    const target = fixture.querySelector('#target');
    const parent = fixture.querySelector('#parent');
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(target, bgNodes);
    const expected = new axe.commons.color.Color(255, 255, 255, 1);
    assert.deepEqual(actual, expected);
    assert.notEqual(bgNodes, [parent]);
  });

  it('should count an implicit label as a background element', () => {
    fixture.innerHTML = html`
      <label id="target" style="background-color: #000;"
        >My label
        <input type="text" />
      </label>
    `;
    const target = fixture.querySelector('#target');
    const bgNodes = [];
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(target, bgNodes);
    const expected = new axe.commons.color.Color(0, 0, 0, 1);
    assert.deepEqual(actual, expected);
  });

  it('handles nested inline elements in the middle of a text', () => {
    fixture.innerHTML = html`
      <div style="height: 1em; overflow:auto; background: cyan">
        <br />
        <b id="target"
          >Text
          <i style="display: inline-block">
            <s><img width="100" height="16" /></s> </i
        ></b>
      </div>
    `;

    const target = fixture.querySelector('#target');
    const bgNodes = [];
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(target, bgNodes);
    const expected = new axe.commons.color.Color(0, 255, 255, 1);
    assert.deepEqual(actual, expected);
  });

  it('should return null for inline elements with position:absolute', () => {
    fixture.innerHTML = html`
      <div style="height: 1em; overflow:auto; position: relative">
        <br />
        <b id="target">
          <img style="width:100px; height:16px; position:absolute" /> Text
        </b>
      </div>
    `;
    axe.testUtils.flatTreeSetup(fixture);
    const target = fixture.querySelector('#target');
    const actual = axe.commons.color.getBackgroundColor(target);
    assert.equal(axe.commons.color.incompleteData.get('bgColor'), 'bgOverlap');
    assert.isNull(actual);
  });

  it('should ignore inline ancestors of non-overlapping elements', () => {
    fixture.innerHTML = html`
      <div style="position:relative;">
        <label style="background-color:black;" id="parent"
          >Label
          <input style="position:absolute; top:20px;" id="target" />
        </label>
      </div>
    `;
    const target = fixture.querySelector('#target');
    const parent = fixture.querySelector('#parent');
    const bgNodes = [];
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(target, bgNodes);
    const expected = new axe.commons.color.Color(255, 255, 255, 1);
    assert.deepEqual(actual, expected);
    assert.notEqual(bgNodes, [parent]);
  });

  describe('cells spanning multiple rows', () => {
    it('keeps a later row behind an opaque cell', () => {
      fixture.innerHTML = html`
        <table cellspacing="0">
          <tr>
            <td rowspan="2" style="background: black">
              <span id="target">Text</span>
            </td>
          </tr>
          <tr style="background: #fdfdfd"></tr>
        </table>
      `;
      axe.testUtils.flatTreeSetup(fixture);
      const target = fixture.querySelector('#target');

      const color = axe.commons.color.getBackgroundColor(target);

      assert.equal(color?.toHexString(), '#000000');
    });

    it('uses the originating row behind a transparent header cell', () => {
      fixture.innerHTML = html`
        <table cellspacing="0">
          <tr style="background: #333" id="origin">
            <th rowspan="0" id="target">Text</th>
          </tr>
          <tr style="background: white"></tr>
        </table>
      `;
      axe.testUtils.flatTreeSetup(fixture);
      const target = fixture.querySelector('#target');
      const backgrounds = [];

      const color = axe.commons.color.getBackgroundColor(target, backgrounds);

      assert.equal(color?.toHexString(), '#333333');
      assert.deepEqual(backgrounds, [fixture.querySelector('#origin')]);
    });

    it('keeps a later row beneath its own overlapping cell', () => {
      fixture.innerHTML = html`
        <table cellspacing="0" style="table-layout: fixed; width: 240px">
          <tr>
            <td rowspan="2" style="background: black">
              <span>First</span>
            </td>
          </tr>
          <tr style="background: #eee; transform: translateX(-120px)">
            <td><span id="target">Other</span></td>
          </tr>
        </table>
      `;
      axe.testUtils.flatTreeSetup(fixture);
      const target = fixture.querySelector('#target');

      const color = axe.commons.color.getBackgroundColor(target);

      assert.equal(color?.toHexString(), '#eeeeee');
    });

    it('keeps partial coverage detection when CSS removes table layout', () => {
      fixture.innerHTML = html`
        <table style="display: block; width: 120px; font: 14px/16px Arial">
          <tbody style="display: block">
            <tr style="display: block; height: 9px; background: #345">
              <td
                rowspan="2"
                style="display: block; position: relative; padding: 0 12px"
              >
                <span id="target">Text</span>
              </td>
            </tr>
            <tr style="display: block; height: 9px; background: #eee"></tr>
          </tbody>
        </table>
      `;
      axe.testUtils.flatTreeSetup(fixture);
      const target = fixture.querySelector('#target');

      const color = axe.commons.color.getBackgroundColor(target);

      assert.isNull(color);
      assert.equal(
        axe.commons.color.incompleteData.get('bgColor'),
        'elmPartiallyObscured'
      );
    });

    it('uses the originating row for text between the rows', () => {
      fixture.innerHTML = html`
        <table cellspacing="10" style="line-height: 6px">
          <tr style="background: #333" id="origin">
            <td rowspan="2" id="target">Text</td>
            <td>First</td>
          </tr>
          <tr style="background: white">
            <td>Second</td>
          </tr>
        </table>
      `;
      axe.testUtils.flatTreeSetup(fixture);
      const target = fixture.querySelector('#target');
      const backgrounds = [];

      const color = axe.commons.color.getBackgroundColor(target, backgrounds);

      assert.equal(color?.toHexString(), '#333333');
      assert.deepEqual(backgrounds, [fixture.querySelector('#origin')]);
    });

    it('ignores the originating row for a cell moved with a transform', () => {
      fixture.innerHTML = html`
        <table cellspacing="0" style="line-height: 20px">
          <tr style="background: #333">
            <td rowspan="2" id="target" style="transform: translateY(100px)">
              Text
            </td>
            <td>First</td>
          </tr>
          <tr>
            <td>Second</td>
          </tr>
        </table>
        <div style="height: 200px"></div>
      `;
      axe.testUtils.flatTreeSetup(fixture);
      const target = fixture.querySelector('#target');

      const color = axe.commons.color.getBackgroundColor(target);

      assert.equal(color?.toHexString(), '#ffffff');
    });

    it('ignores a hidden originating row', () => {
      fixture.innerHTML = html`
        <table cellspacing="0" style="background: #333">
          <tr style="background: white; visibility: hidden">
            <td rowspan="2" style="visibility: visible">
              <span id="target">Text</span>
            </td>
          </tr>
          <tr style="background: #eee"></tr>
        </table>
      `;
      axe.testUtils.flatTreeSetup(fixture);
      const target = fixture.querySelector('#target');

      const color = axe.commons.color.getBackgroundColor(target);

      assert.equal(color?.toHexString(), '#333333');
    });

    it('blends a partially transparent cell with its own row', () => {
      fixture.innerHTML = html`
        <table cellspacing="0">
          <tr style="background: white">
            <td rowspan="2" style="background: rgba(0,0,0,0.5)">
              <span id="target">Text</span>
            </td>
          </tr>
          <tr style="background: black"></tr>
        </table>
      `;
      axe.testUtils.flatTreeSetup(fixture);
      const target = fixture.querySelector('#target');

      const color = axe.commons.color.getBackgroundColor(target);

      assertColorsClose(
        color,
        new axe.commons.color.Color(127.5, 127.5, 127.5, 1)
      );
    });
  });

  it('should handle multiple ancestors of the same name', () => {
    fixture.innerHTML = html`
      <div style="background-color: #007acc;">
        <table style="width: 100%;">
          <tr style="background-color: #fff;">
            <td>
              <table style="width:100%">
                <tr style="background-color: #f3f3f3; height:40px;" id="parent">
                  <td style="display: table-cell; color:#007acc" id="target">
                    Cell content
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
      </div>
    `;
    const target = fixture.querySelector('#target'),
      parent = fixture.querySelector('#parent');
    const bgNodes = [];
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(target, bgNodes);
    const expected = new axe.commons.color.Color(243, 243, 243, 1);
    assert.deepEqual(actual, expected);
    assert.deepEqual(bgNodes, [parent]);
  });

  it('should use hierarchical DOM traversal if possible', () => {
    fixture.innerHTML = html`
      <div
        id="parent"
        style="height: 40px; width: 30px; 
       background-color: white;"
      >
        <div
          id="target"
          style="height: 20px; width: 25px; z-index: 25; position:relative;"
        ></div>
      </div>
      <div
        id="shifted"
        style="position: relative; top: -10px; height: 40px; width: 35px; 
       background-color: black; z-index: 15;"
      ></div>
    `;
    const target = fixture.querySelector('#target');
    const parent = fixture.querySelector('#parent');
    const bgNodes = [];
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(target, bgNodes);

    const expected = new axe.commons.color.Color(255, 255, 255, 1);
    assertColorsClose(actual, expected);
    assert.deepEqual(bgNodes, [parent]);
  });

  it('should ignore 0-height elements', () => {
    fixture.innerHTML = html`
      <div
        id="parent"
        style="height: 40px; width: 30px; 
      background-color: white; position: relative; z-index: 5"
      >
        <div float="left" style="height: 0px; background-color: black">
          <div
            id="target"
            style="height: 20px; width: 25px; z-index: 25;"
          ></div>
        </div>
      </div>
    `;
    const target = fixture.querySelector('#target');
    const parent = fixture.querySelector('#parent');
    const bgNodes = [];
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(target, bgNodes);

    const expected = new axe.commons.color.Color(255, 255, 255, 1);
    assertColorsClose(actual, expected);
    assert.deepEqual(bgNodes, [parent]);
  });

  it('should use visual traversal when needed', () => {
    fixture.innerHTML = html`
      <div
        id="parent"
        style="height: 40px; width: 30px; 
       background-color: white; position: relative; z-index: 5"
      >
        <div
          id="target"
          style="position: relative; top: 1px; height: 20px; width: 25px; z-index: 25;"
        ></div>
        <div
          id="shifted"
          style="position: relative; top: -30px; height: 40px; width: 35px; 
       background-color: black; z-index: 15;"
        ></div>
      </div>
    `;

    const target = fixture.querySelector('#target');
    const shifted = fixture.querySelector('#shifted');
    const bgNodes = [];
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(target, bgNodes, false);
    const expected = new axe.commons.color.Color(0, 0, 0, 1);

    assert.deepEqual(bgNodes, [shifted]);

    assertColorsClose(actual, expected);
  });

  it('should return null when encountering background images during visual traversal', () => {
    fixture.innerHTML = html`
      <div
        id="parent"
        style="height: 40px; width: 30px; 
       background-color: white; position: relative; z-index: 5"
      >
        <div
          id="target"
          style="position: relative; top: 1px; height: 20px;
      	 width: 25px; z-index: 25; background:rgba(0,125,0,0.5);"
        ></div>
        <div
          id="shifted"
          style="position: absolute; top: 0px; height: 40px; 
          background-image: url(foobar.png);
      	 width: 35px; z-index: 15;"
        ></div>
      </div>
    `;

    const target = fixture.querySelector('#target');
    const bgNodes = [];
    axe.testUtils.flatTreeSetup(fixture);
    const outcome = axe.commons.color.getBackgroundColor(
      target,
      bgNodes,
      false
    );
    assert.isNull(outcome);
    assert.equal(axe.commons.color.incompleteData.get('bgColor'), 'bgImage');
  });

  it('should return null when encountering image nodes during visual traversal', () => {
    fixture.innerHTML = html`
      <div
        id="parent"
        style="height: 40px; width: 30px; 
       background-color: white; position: relative; z-index: 5"
      >
        <div
          id="shifted"
          style="position: absolute; top: -10px; height: 40px; 
      	 width: 35px; z-index: 15;"
        >
          <img src="some-img.png" width="35" height="40" />
        </div>
        <div
          id="target"
          style="position: relative; top: 1px; height: 20px;
      	 width: 25px; z-index: 25; background:rgba(0,125,0,0.5);"
        ></div>
      </div>
    `;

    const target = fixture.querySelector('#target');
    const bgNodes = [];
    axe.testUtils.flatTreeSetup(fixture);
    const outcome = axe.commons.color.getBackgroundColor(
      target,
      bgNodes,
      false
    );
    assert.isNull(outcome);
    assert.equal(axe.commons.color.incompleteData.get('bgColor'), 'imgNode');
  });

  it('returns elements with negative z-index', () => {
    fixture.innerHTML = html`
      <div
        id="sibling"
        style="z-index:-1; position:absolute; width:100%; height:2em; background: #000"
      ></div>
      <div id="target">Some text</div>
    `;

    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(
      document.getElementById('target'),
      []
    );

    const expected = new axe.commons.color.Color(0, 0, 0, 1);

    assertColorsClose(actual, expected);
  });

  it('returns negative z-index elements when body has a background', () => {
    fixture.innerHTML = html`
      <div
        id="sibling"
        style="z-index:-1; position:absolute; width:100%; height:2em; background: #000"
      ></div>
      <div id="target">Some text</div>
    `;

    document.body.style.background = '#FFF';
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(
      document.getElementById('target'),
      []
    );

    const expected = new axe.commons.color.Color(0, 0, 0, 1);

    assertColorsClose(actual, expected);
  });

  describe('with a negative z-index element and content directly inside a body with a background', () => {
    let content;
    beforeEach(() => {
      content = document.createElement('div');
      content.style.display = 'contents';
      document.body.appendChild(content);
    });

    afterEach(() => {
      content.remove();
    });

    it('returns the color of the negative z-index element', () => {
      content.innerHTML = html`
        <div
          style="z-index: -1; position: absolute; width: 100%; height: 40px; background: #000"
        ></div>
        <p id="target" style="margin: 0">Some text</p>
      `;
      axe.testUtils.flatTreeSetup(document.documentElement);
      const target = content.querySelector('#target');

      const color = axe.commons.color.getBackgroundColor(target);

      assert.equal(color?.toHexString(), '#000000');
    });

    it('returns null when only some lines of text are over the element', () => {
      content.innerHTML = html`
        <div
          style="z-index: -1; position: absolute; width: 100%; height: 20px; background: #123"
        ></div>
        <p id="target" style="margin: 0; line-height: 20px">Some<br />text</p>
      `;
      axe.testUtils.flatTreeSetup(document.documentElement);
      const target = content.querySelector('#target');

      const color = axe.commons.color.getBackgroundColor(target);

      assert.isNull(color);
      assert.equal(
        axe.commons.color.incompleteData.get('bgColor'),
        'elmPartiallyObscuring'
      );
    });

    it('returns the color of the element for text of the body', () => {
      content.innerHTML = html`
        <div
          style="z-index: -1; position: fixed; inset: 0; background: #000"
        ></div>
      `;
      const text = document.createTextNode('Some text');
      document.body.appendChild(text);
      try {
        axe.testUtils.flatTreeSetup(document.documentElement);

        const color = axe.commons.color.getBackgroundColor(document.body);

        assert.equal(color?.toHexString(), '#000000');
      } finally {
        text.remove();
      }
    });
  });

  it('should return null for negative z-index element when html and body have a background', () => {
    fixture.innerHTML = html`
      <div style="width: 200px; height: 200px;"></div>
      <div
        id="target"
        style="z-index:-1; position:absolute; top: 100px; width:100%; height:2em; background: #000"
      ></div>
    `;

    document.documentElement.style.background = '#0F0';
    document.body.style.background = '#FFF';
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(
      document.getElementById('target'),
      []
    );

    assert.isNull(actual);
  });

  it('should return background color for inline elements that do not fit the viewport', () => {
    let body = '';
    for (var i = 0; i < 300; i++) {
      body += 'foo<br />';
    }
    fixture.innerHTML = html`<em>${body}</em>`;
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(fixture, []);
    const expected = new axe.commons.color.Color(255, 255, 255, 1);
    assertColorsClose(actual, expected);
  });

  it('should return the body bgColor when content does not overlap', () => {
    fixture.innerHTML = html`
      <div style="height: 20px; width: 30px; background-color: red;">
        <div
          id="target"
          style="height:20px; top: 25px; width: 45px; position:absolute;"
        >
          Text
        </div>
      </div>
    `;
    axe.testUtils.flatTreeSetup(fixture);
    const target = fixture.querySelector('#target');
    const actual = axe.commons.color.getBackgroundColor(target, []);
    const expected = new axe.commons.color.Color(255, 255, 255, 1);
    assert.deepEqual(actual, expected);
  });

  it('should return the html canvas inherited from body bgColor when element content does not overlap with body', () => {
    fixture.innerHTML =
      '<div id="target" style="position: relative; top: 2px; height: 10px;">Text</div>';

    // size body element so that target element is positioned outside of background
    const originalHeight = document.body.style.height;
    const originalMargin = document.body.style.margin;
    document.body.style.height = '1px';
    document.body.style.background = '#000';
    document.body.style.margin = 0;

    try {
      axe.testUtils.flatTreeSetup(fixture);
      var target = fixture.querySelector('#target');
      var actual = axe.commons.color.getBackgroundColor(target, []);
      var expected = new axe.commons.color.Color(0, 0, 0, 1);
      assert.deepEqual(actual, expected);
    } finally {
      document.body.style.height = originalHeight;
      document.body.style.margin = originalMargin;
    }
  });

  it('should return the html canvas bgColor when element content does not overlap with body', () => {
    fixture.innerHTML =
      '<div id="target" style="position: relative; top: 2px;">Text</div>';

    // size body element so that target element is positioned outside of background
    const originalHeight = document.body.style.height;
    document.body.style.height = '1px';
    document.body.style.background = '#0f0';
    document.documentElement.style.background = '#f00';

    try {
      axe.testUtils.flatTreeSetup(fixture);
      var target = fixture.querySelector('#target');
      var actual = axe.commons.color.getBackgroundColor(target, []);
      var expected = new axe.commons.color.Color(255, 0, 0, 1);
      assert.deepEqual(actual, expected);
    } finally {
      document.body.style.height = originalHeight;
    }
  });

  it('should apply mix-blend-mode', () => {
    fixture.innerHTML = html`
      <div style="background-color: rgba(255, 255, 255, 1)">
        <div style="background-color: rgba(0, 128, 0, 0.25)">
          <div
            id="target"
            style="background-color: rgba(255, 0, 0, 0.5); mix-blend-mode: exclusion;"
          >
            exclusion1
          </div>
        </div>
      </div>
    `;

    axe.testUtils.flatTreeSetup(fixture);
    const target = fixture.querySelector('#target');
    const actual = axe.commons.color.getBackgroundColor(target, []);

    assert.closeTo(actual.red, 128, 0);
    assert.closeTo(actual.green, 223, 0);
    assert.closeTo(actual.blue, 191, 0);
    assert.closeTo(actual.alpha, 1, 0);
  });

  it('finds colors in shadow boundaries', () => {
    fixture.innerHTML = '<div id="container"></div>';
    const container = fixture.querySelector('#container');
    const shadow = container.attachShadow({ mode: 'open' });
    shadow.innerHTML = html`
      <div style="background-color: black;">
        <span id="shadowTarget" style="color: #ccc;">Text</span>
      </div>
    `;
    axe.testUtils.flatTreeSetup(fixture);

    const target = shadow.querySelector('#shadowTarget');
    const actual = axe.commons.color.getBackgroundColor(target, []);

    const expected = new axe.commons.color.Color(0, 0, 0, 1);
    assert.deepEqual(actual, expected);
  });

  it('finds colors across shadow boundaries', () => {
    fixture.innerHTML =
      '<div id="container" style="background-color:black;"></div>';
    const container = fixture.querySelector('#container');
    const shadow = container.attachShadow({ mode: 'open' });
    shadow.innerHTML =
      '<span id="shadowTarget" style="color:#ccc;">Text</span>';
    axe.testUtils.flatTreeSetup(fixture);

    const target = shadow.querySelector('#shadowTarget');
    const actual = axe.commons.color.getBackgroundColor(target, [], false);
    const expected = new axe.commons.color.Color(0, 0, 0, 1);
    assert.deepEqual(actual, expected);
  });

  it('finds colors for text slotted into a slot with a box', () => {
    fixture.innerHTML = '<span id="container">Slotted</span>';
    const container = fixture.querySelector('#container');
    const shadow = container.attachShadow({ mode: 'open' });
    shadow.innerHTML =
      '<button id="shadowTarget" style="background: black;"><slot style="display: inline-block;"></slot></button>';
    axe.testUtils.flatTreeSetup(fixture);

    const target = shadow.querySelector('#shadowTarget');
    const actual = axe.commons.color.getBackgroundColor(target, []);
    const expected = new axe.commons.color.Color(0, 0, 0, 1);
    assert.deepEqual(actual, expected);
  });

  it('finds colors for text slotted through nested slots with a box', () => {
    fixture.innerHTML = '<span id="container">Slotted</span>';
    const outer = fixture
      .querySelector('#container')
      .attachShadow({ mode: 'open' });
    outer.innerHTML = '<div><slot style="display: inline-block;"></slot></div>';
    const inner = outer.querySelector('div').attachShadow({ mode: 'open' });
    inner.innerHTML =
      '<button id="shadowTarget" style="background: black;"><slot style="display: inline-block;"></slot></button>';
    axe.testUtils.flatTreeSetup(fixture);

    const target = inner.querySelector('#shadowTarget');
    const actual = axe.commons.color.getBackgroundColor(target, []);
    assert.deepEqual(actual, new axe.commons.color.Color(0, 0, 0, 1));
  });

  it('includes the background of a slot with a box', () => {
    fixture.innerHTML = '<span id="container">Slotted</span>';
    const container = fixture.querySelector('#container');
    const shadow = container.attachShadow({ mode: 'open' });
    shadow.innerHTML =
      '<button id="shadowTarget" style="background: black; padding: 0; border: 0;"><slot style="display: block; background: #f00;"></slot></button>';
    axe.testUtils.flatTreeSetup(fixture);

    const target = shadow.querySelector('#shadowTarget');
    const bgNodes = [];
    const actual = axe.commons.color.getBackgroundColor(target, bgNodes);
    const expected = new axe.commons.color.Color(255, 0, 0, 1);
    assert.deepEqual(actual, expected);
    assert.deepEqual(bgNodes, [shadow.querySelector('slot')]);
  });

  it('returns null for a slot with a box that is not inside the element', () => {
    fixture.innerHTML = '<span id="container">Slotted</span>';
    const container = fixture.querySelector('#container');
    const shadow = container.attachShadow({ mode: 'open' });
    shadow.innerHTML =
      '<button id="shadowTarget">Text</button>' +
      '<slot style="display: block; position: absolute; top: 0; left: 0; width: 300px; height: 100px;"></slot>';
    axe.testUtils.flatTreeSetup(fixture);

    const target = shadow.querySelector('#shadowTarget');
    const actual = axe.commons.color.getBackgroundColor(target, []);
    assert.isNull(actual);
    assert.equal(axe.commons.color.incompleteData.get('bgColor'), 'bgOverlap');
  });

  it('finds colors for the fallback text of a slot with a box', () => {
    fixture.innerHTML = '<span id="container"></span>';
    const container = fixture.querySelector('#container');
    const shadow = container.attachShadow({ mode: 'open' });
    shadow.innerHTML =
      '<button id="shadowTarget" style="background: black;"><slot style="display: inline-block;">Fallback</slot></button>';
    axe.testUtils.flatTreeSetup(fixture);

    const target = shadow.querySelector('#shadowTarget');
    const actual = axe.commons.color.getBackgroundColor(target, []);
    assert.deepEqual(actual, new axe.commons.color.Color(0, 0, 0, 1));
  });

  [
    ['a background', '<slot name="cover" style="background: #333"></slot>'],
    ['a border', '<slot name="cover" style="border: 20px solid"></slot>'],
    ['fallback text', '<slot name="cover">Fallback text</slot>']
  ].forEach(([title, cover]) => {
    it(`returns null for another slot with ${title} on top of the text`, () => {
      fixture.innerHTML =
        '<div id="target" style="position: relative">Slotted</div>';
      const target = fixture.querySelector('#target');
      const shadow = target.attachShadow({ mode: 'open' });
      shadow.innerHTML = `
        <style>
          [name] { display: block; position: absolute; inset: 0 }
        </style>
        <slot></slot>${cover}`;
      axe.testUtils.flatTreeSetup(fixture);

      assert.isNull(axe.commons.color.getBackgroundColor(target, []));
      assert.equal(
        axe.commons.color.incompleteData.get('bgColor'),
        'bgOverlap'
      );
    });
  });

  it('returns null for a slot with a box and a pseudo element', () => {
    fixture.innerHTML = '<span id="container">Slotted</span>';
    const container = fixture.querySelector('#container');
    const shadow = container.attachShadow({ mode: 'open' });
    shadow.innerHTML = `
      <style>
        slot { display: block; position: relative }
        slot::after { content: ''; position: absolute; inset: 0; background: #333 }
      </style>
      <button id="shadowTarget"><slot></slot></button>`;
    axe.testUtils.flatTreeSetup(fixture);

    const target = shadow.querySelector('#shadowTarget');
    assert.isNull(axe.commons.color.getBackgroundColor(target, []));
    assert.equal(axe.commons.color.incompleteData.get('bgColor'), 'bgOverlap');
  });

  [
    'color: #fff',
    'opacity: 0.5',
    'font-size: 40px',
    'font-weight: 900'
  ].forEach(style => {
    it(`returns null for a slot with a box and ${style}`, () => {
      fixture.innerHTML = '<span id="container">Slotted</span>';
      const container = fixture.querySelector('#container');
      const shadow = container.attachShadow({ mode: 'open' });
      shadow.innerHTML = `<button id="shadowTarget"><slot style="display: inline-block; ${style}"></slot></button>`;
      axe.testUtils.flatTreeSetup(fixture);

      const target = shadow.querySelector('#shadowTarget');
      const actual = axe.commons.color.getBackgroundColor(target, []);
      assert.isNull(actual);
      assert.equal(
        axe.commons.color.incompleteData.get('bgColor'),
        'bgOverlap'
      );
    });
  });

  it('should count an implicit label as a background element inside shadow dom', () => {
    fixture.innerHTML = '<div id="container"></div>';
    const container = fixture.querySelector('#container');
    const shadow = container.attachShadow({ mode: 'open' });
    shadow.innerHTML =
      '<div><label id="target" style="background-color:#000;">Text<input type="text"></label></div>';

    const target = shadow.querySelector('#target');
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(target, []);
    const expected = new axe.commons.color.Color(0, 0, 0, 1);
    assert.deepEqual(actual, expected);
  });

  it('finds colors for absolutely positioned elements across shadow boundaries', () => {
    fixture.innerHTML =
      '<div id="container" style="background-color:black; height:20px; position:relative;"></div>';
    const container = fixture.querySelector('#container');
    const shadow = container.attachShadow({ mode: 'open' });
    shadow.innerHTML =
      '<div id="shadowTarget" style="color:#333; height:20px; position:absolute; top:20px;">Text</div>';
    axe.testUtils.flatTreeSetup(fixture);

    const target = shadow.querySelector('#shadowTarget');
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(target, []);
    const expected = new axe.commons.color.Color(255, 255, 255, 1);
    assert.deepEqual(actual, expected);
  });

  it('finds a color for absolutely positioned content when background is in shadow dom', () => {
    fixture.innerHTML = html`
      <div id="elm1" style="width:10em; height:0; position:absolute;"></div>
      <div id="elm2" style="color:green; position:absolute;">Text</div>
    `;

    const elm1 = document.querySelector('#elm1');
    const shadow1 = elm1.attachShadow({ mode: 'open' });
    shadow1.innerHTML =
      '<div style="background:rgba(0,0,0,1); height:10em;"></div>';
    const elm2 = document.querySelector('#elm2');
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(elm2, []);
    const expected = new axe.commons.color.Color(0, 0, 0, 1);
    assert.deepEqual(actual, expected);
  });

  it('finds colors for content rendered across multiple shadow boundaries', () => {
    fixture.innerHTML = html`
      <div style="position:relative;">
        <div id="elm1" style="width:10em;"></div>
        <div id="elm2"></div>
      </div>
    `;

    const elm1 = document.querySelector('#elm1');
    const shadow1 = elm1.attachShadow({ mode: 'open' });
    shadow1.innerHTML =
      '<div style="background:rgba(0,0,0,1); height:10em;"></div>';
    const elm2 = document.querySelector('#elm2');
    const shadow2 = elm2.attachShadow({ mode: 'open' });
    shadow2.innerHTML = html`
      <div
        id="elm3"
        style="background:rgba(255,255,255,0.5);color:green;height:10em;top:0;position:absolute;"
      >
        Text
      </div>
    `;

    const elm3 = shadow2.querySelector('#elm3');
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(elm3, []);
    const expected = new axe.commons.color.Color(128, 128, 128, 1);
    assertColorsClose(actual, expected, 2, 0);
  });

  it('finds colors for multiline elements across shadow boundaries', () => {
    fixture.innerHTML =
      '<div id="container" style="background-color:black; height:40px;"></div>';
    const container = fixture.querySelector('#container');
    const shadow = container.attachShadow({ mode: 'open' });
    shadow.innerHTML =
      '<div id="shadowTarget" style="color:#333;">Text<br>More text</div>';
    axe.testUtils.flatTreeSetup(fixture);
    const target = shadow.querySelector('#shadowTarget');
    const actual = axe.commons.color.getBackgroundColor(target, []);
    const expected = new axe.commons.color.Color(0, 0, 0, 1);
    assert.deepEqual(actual, expected);
  });

  (shadowSupported ? xit : xit)(
    'returns null for multiline elements not fully covering parents across shadow boundaries',
    () => {
      fixture.innerHTML =
        '<div id="container" style="background-color:black; height:20px;"></div>';
      const container = fixture.querySelector('#container');
      const shadow = container.attachShadow({ mode: 'open' });
      shadow.innerHTML =
        '<div id="shadowTarget" style="color:#333;">Text<br>More text</div>';
      axe.testUtils.flatTreeSetup(fixture);
      const target = shadow.querySelector('#shadowTarget');
      const actual = axe.commons.color.getBackgroundColor(target, []);
      assert.isNull(actual);
    }
  );

  it('returns a color for slotted content', () => {
    fixture.innerHTML = '<div id="container"></div>';
    const div = fixture.querySelector('#container');
    div.innerHTML = '<a href="">Link</a>';
    const shadow = div.attachShadow({ mode: 'open' });
    shadow.innerHTML = '<p style="background-color: #000;"><slot></slot></p>';
    axe.testUtils.flatTreeSetup(fixture);
    const linkElm = div.querySelector('a');
    const actual = axe.commons.color.getBackgroundColor(linkElm, []);
    const expected = new axe.commons.color.Color(0, 0, 0, 1);
    assert.deepEqual(actual, expected);
  });

  it('should return the text-shadow mixed in with the background', () => {
    fixture.innerHTML = html`
      <div
        id="parent"
        style="height: 40px; width: 30px; background-color: #800000;"
      >
        <div
          id="target"
          style="height: 20px; width: 15px; text-shadow: red 0 0 1em"
        >
          foo
        </div>
      </div>
    `;
    const target = fixture.querySelector('#target');
    const parent = fixture.querySelector('#parent');
    const bgNodes = [];
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(target, bgNodes);

    // is 128 without the shadow
    const expected = new axe.commons.color.Color(145, 0, 0, 1);
    assertColorsClose(actual, expected);
    assert.deepEqual(bgNodes, [parent]);
  });

  it('ignores thin text-shadows', () => {
    fixture.innerHTML = html`
      <div
        id="parent"
        style="height: 40px; width: 30px; background-color: #000;"
      >
        <div
          id="target"
          style="height: 20px; width: 15px; text-shadow: red 0 0 0.05em"
        >
          foo
        </div>
      </div>
    `;
    const target = fixture.querySelector('#target');
    const bgNodes = [];
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(target, bgNodes);
    const expected = new axe.commons.color.Color(0, 0, 0, 1);
    assert.deepEqual(actual, expected);
  });

  it('filters small shadows, while keeping larger ones', () => {
    fixture.innerHTML = html`
      <div
        id="parent"
        style="height: 40px; width: 30px; background-color: #800000;"
      >
        <div
          id="target"
          style="
    height: 20px; 
    width: 15px; 
    text-shadow: red 0 0 1em, black 1px 1px 0;"
        >
          foo
        </div>
      </div>
    `;
    const target = fixture.querySelector('#target');
    const parent = fixture.querySelector('#parent');
    const bgNodes = [];
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(target, bgNodes);

    // is 128 without the shadow
    const expected = new axe.commons.color.Color(145, 0, 0, 1);
    assertColorsClose(actual, expected);
    assert.deepEqual(bgNodes, [parent]);
  });

  it('ignores text-shadows thinner than shadowOutlineEmMax', () => {
    fixture.innerHTML = html`
      <div style="height: 40px; width: 30px; background-color: #800000;">
        <div
          id="target"
          style="height: 20px; width: 15px; text-shadow: red 0 0 1em, green 0 0 0.5em"
        >
          foo
        </div>
      </div>
    `;
    const target = fixture.querySelector('#target');
    const bgNodes = [];
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(target, bgNodes, 1);

    // is 128 without the shadow
    const expected = new axe.commons.color.Color(145, 0, 0, 1);
    assertColorsClose(actual, expected);
  });

  it('calculates background of a textarea', () => {
    fixture.innerHTML =
      '<textarea id="target" style="background: red">Hello</textarea>';
    const target = fixture.querySelector('#target');
    axe.testUtils.flatTreeSetup(fixture);
    const bgNodes = [];
    const actual = axe.commons.color.getBackgroundColor(target, bgNodes, 1);

    const expected = new axe.commons.color.Color(255, 0, 0, 1);
    assertColorsClose(actual, expected);
  });

  describe('body and document', () => {
    it('returns the body background', () => {
      fixture.innerHTML = '<div id="target">elm</div>';
      document.body.style.background = '#F00';

      axe.testUtils.flatTreeSetup(fixture);
      const actual = axe.commons.color.getBackgroundColor(
        document.getElementById('target'),
        []
      );
      const expected = new axe.commons.color.Color(255, 0, 0, 1);
      assertColorsClose(actual, expected);
    });

    it('returns the body background even when the body is MUCH larger than the screen', () => {
      fixture.innerHTML = '<div id="target" style="height:20000px;">elm</div>';
      document.body.style.background = '#F00';

      axe.testUtils.flatTreeSetup(fixture);
      const actual = axe.commons.color.getBackgroundColor(
        document.getElementById('target'),
        []
      );
      const expected = new axe.commons.color.Color(255, 0, 0, 1);

      assertColorsClose(actual, expected);
    });

    it('returns the html background', () => {
      fixture.innerHTML = '<div id="target"><label>elm<input></label></div>';
      document.documentElement.style.background = '#0F0';
      document.body.setAttribute('style', 'background: unset');

      axe.testUtils.flatTreeSetup(fixture);
      const actual = axe.commons.color.getBackgroundColor(
        document.getElementById('target'),
        []
      );
      document.body.removeAttribute('style');
      const expected = new axe.commons.color.Color(0, 255, 0, 1);

      assertColorsClose(actual, expected);
    });

    it('returns the html background when body does not cover the element', () => {
      fixture.innerHTML =
        '<div id="target" style="position: absolute; top: 1000px;">elm<input></div>';
      document.documentElement.style.background = '#0F0';
      document.body.style.background = '#00F';

      axe.testUtils.flatTreeSetup(fixture);
      const actual = axe.commons.color.getBackgroundColor(
        document.getElementById('target'),
        []
      );
      const expected = new axe.commons.color.Color(0, 255, 0, 1);

      assertColorsClose(actual, expected);
    });

    it('returns the body background when body does cover the element', () => {
      fixture.innerHTML = '<div id="target"><label>elm<input></label></div>';
      document.documentElement.style.background = '#0F0';
      document.body.style.background = '#00F';

      axe.testUtils.flatTreeSetup(fixture);
      const actual = axe.commons.color.getBackgroundColor(
        document.getElementById('target'),
        []
      );
      const expected = new axe.commons.color.Color(0, 0, 255, 1);

      assertColorsClose(actual, expected);
    });

    it('returns both the html and body background if the body has alpha', () => {
      fixture.innerHTML = '<div id="target"><label>elm<input></label></div>';
      document.documentElement.style.background = '#0F0';
      document.body.style.background = 'rgba(0, 0, 255, 0.5)';

      axe.testUtils.flatTreeSetup(fixture);
      const actual = axe.commons.color.getBackgroundColor(
        document.getElementById('target'),
        []
      );
      const expected = new axe.commons.color.Color(0, 128, 128, 1);

      assertColorsClose(actual, expected);
    });
  });

  describe('without a page background', () => {
    const root = document.documentElement;
    let target;

    beforeEach(() => {
      document.body.style.background = 'none';
      fixture.innerHTML = '<p id="target">Hello World</p>';
      target = fixture.querySelector('#target');
      axe.testUtils.flatTreeSetup(fixture);
    });

    afterEach(() => {
      sinon.restore();
      root.removeAttribute('style');
      document.body.removeAttribute('style');
    });

    it('returns white in a light color scheme', () => {
      root.style.colorScheme = 'light';
      const actual = axe.commons.color.getBackgroundColor(target, []);
      assert.equal(actual.toHexString(), '#ffffff');
    });

    it('returns the color of the browser in a dark color scheme', () => {
      root.style.colorScheme = 'dark';
      const actual = axe.commons.color.getBackgroundColor(target, []);
      assert.equal(actual.alpha, 1);
      assert.isBelow(actual.getRelativeLuminance(), 0.05);
    });

    it('mixes a semi-transparent background with the color of the browser', () => {
      root.style.colorScheme = 'dark';
      target.style.backgroundColor = 'rgb(255 255 255 / 50%)';
      const actual = axe.commons.color.getBackgroundColor(target, []);
      assert.isAbove(actual.red, 125);
      assert.isBelow(actual.red, 160);
    });

    it('is not read when a background is opaque', () => {
      const animate = sinon.spy(root, 'animate');
      target.style.cssText = 'background-color: rgb(0 0 128); opacity: 0.99';
      target.parentNode.style.backgroundColor = 'rgb(0 0 128)';
      const actual = axe.commons.color.getBackgroundColor(target, []);
      assert.equal(actual.toHexString(), '#000080');
      sinon.assert.notCalled(animate);
    });

    it('leaves no animation and no attribute behind', () => {
      root.style.colorScheme = 'dark';
      const attributes = root.getAttribute('style');
      axe.commons.color.getBackgroundColor(target, []);
      assert.lengthOf(document.getAnimations(), 0);
      assert.equal(root.getAttribute('style'), attributes);
    });

    it('returns the color of the browser when the html element has the same text color', () => {
      root.style.colorScheme = 'dark';
      root.style.color = 'Canvas';
      const actual = axe.commons.color.getBackgroundColor(target, []);
      assert.isBelow(actual.getRelativeLuminance(), 0.05);
    });

    ['column-rule-color', 'flood-color'].forEach(property => {
      it(`returns the color of the browser when ${property} is important`, () => {
        root.style.colorScheme = 'dark';
        root.style.setProperty(property, '#123', 'important');
        const actual = axe.commons.color.getBackgroundColor(target, []);
        assert.equal(actual.alpha, 1);
        assert.isBelow(actual.getRelativeLuminance(), 0.05);
        assert.notEqual(actual.toHexString(), '#112233');
      });
    });

    it('returns white when the animation has no effect', () => {
      root.style.colorScheme = 'dark';
      root.style.setProperty('column-rule-color', '#123', 'important');
      root.style.setProperty('flood-color', '#123', 'important');
      const actual = axe.commons.color.getBackgroundColor(target, []);
      assert.equal(actual.toHexString(), '#ffffff');
    });

    it('returns white when the color of the browser cannot be read', () => {
      root.style.colorScheme = 'dark';
      sinon.stub(root, 'animate').throws(new Error('not supported'));
      const actual = axe.commons.color.getBackgroundColor(target, []);
      assert.equal(actual.toHexString(), '#ffffff');
    });
  });

  it('returns the page background for SVG text with no shapes behind it', () => {
    fixture.innerHTML = html`
      <div style="background-color: #000000;">
        <svg width="200" height="50">
          <text id="target" x="10" y="30" fill="#ffffff">Hello</text>
        </svg>
      </div>
    `;
    const target = fixture.querySelector('#target');
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(target, []);
    const expected = new axe.commons.color.Color(0, 0, 0, 1);
    assertColorsClose(actual, expected);
  });

  it("returns the svg element's own background color", () => {
    fixture.innerHTML = html`
      <svg width="200" height="50" style="background-color: #008000;">
        <text id="target" x="10" y="30" fill="#ffffff">Hello</text>
      </svg>
    `;
    const target = fixture.querySelector('#target');
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(target, []);
    const expected = new axe.commons.color.Color(0, 128, 0, 1);
    assertColorsClose(actual, expected);
  });

  it('returns null and sets imgNode when a painted shape overlaps SVG text', () => {
    fixture.innerHTML = html`
      <svg width="200" height="50">
        <rect x="0" y="0" width="200" height="50" fill="#000000"></rect>
        <text id="target" x="10" y="30" fill="#ffffff">Hello</text>
      </svg>
    `;
    const target = fixture.querySelector('#target');
    const svg = fixture.querySelector('svg');
    const bgNodes = [];
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(target, bgNodes);
    assert.isNull(actual);
    assert.equal(axe.commons.color.incompleteData.get('bgColor'), 'imgNode');
    assert.deepEqual(bgNodes, [svg]);
  });

  it('ignores a painted shape that does not overlap the SVG text', () => {
    fixture.innerHTML = html`
      <svg width="400" height="50">
        <rect x="300" y="0" width="50" height="50" fill="#000000"></rect>
        <text id="target" x="10" y="30" fill="#949494">Hello</text>
      </svg>
    `;
    const target = fixture.querySelector('#target');
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(target, []);
    const expected = new axe.commons.color.Color(255, 255, 255, 1);
    assertColorsClose(actual, expected);
  });

  it('uses a background behind the scroll region for text below its fold', () => {
    const target = axe.testUtils.queryFixture(html`
      <div style="background: #123; height: 100px">
        <div style="height: 80px; overflow: auto">
          <div style="height: 300px"></div>
          <p id="target">Text</p>
        </div>
      </div>
    `).actualNode;
    const actual = axe.commons.color.getBackgroundColor(target);
    assert.equal(actual?.toHexString(), '#112233');
  });

  it('does not use a background that covers only part of the scroll region', () => {
    const target = axe.testUtils.queryFixture(html`
      <div style="background: #123; height: 50px">
        <div style="height: 80px; overflow: auto">
          <div style="height: 300px"></div>
          <p id="target">Text</p>
        </div>
      </div>
    `).actualNode;
    assert.isNull(axe.commons.color.getBackgroundColor(target));
    assert.equal(
      axe.commons.color.incompleteData.get('bgColor'),
      'elmPartiallyObscured'
    );
  });

  it('ignores the part of the scroll region that an overflow:hidden ancestor cuts off', () => {
    const target = axe.testUtils.queryFixture(html`
      <div
        style="background: #123; width: 200px; height: 80px; overflow: hidden"
      >
        <div style="width: 217px; height: 97px; overflow: auto">
          <div style="height: 300px"></div>
          <p id="target">Text</p>
        </div>
      </div>
    `).actualNode;
    const actual = axe.commons.color.getBackgroundColor(target);
    assert.equal(actual?.toHexString(), '#112233');
  });

  it('ignores the part of the scroll region that the border of an overflow:hidden ancestor cuts off', () => {
    const target = axe.testUtils.queryFixture(html`
      <div
        style="border: 1px solid #ccc; width: 199.4px; height: 80px; overflow: hidden"
      >
        <div style="background: #123; height: 80px">
          <div style="margin-right: -17px; height: 97px; overflow: auto">
            <div style="height: 300px"></div>
            <p id="target">Text</p>
          </div>
        </div>
      </div>
    `).actualNode;
    const actual = axe.commons.color.getBackgroundColor(target);
    assert.equal(actual?.toHexString(), '#112233');
  });

  ['hidden auto', 'clip'].forEach(overflow => {
    it(`ignores the part of the scroll region that an overflow:${overflow} ancestor cuts off`, () => {
      const target = axe.testUtils.queryFixture(html`
        <div
          style="background: #123; width: 200px; height: 80px; overflow: ${overflow}"
        >
          <div style="margin-right: -17px; height: 80px; overflow: auto">
            <div style="height: 300px"></div>
            <p id="target">Text</p>
          </div>
        </div>
      `).actualNode;
      const actual = axe.commons.color.getBackgroundColor(target);
      assert.equal(actual?.toHexString(), '#112233');
    });
  });

  it('does not use a background behind a scroll region that the text is positioned out of', () => {
    const target = axe.testUtils.queryFixture(html`
      <div style="position: relative">
        <div style="background: #123; height: 80px">
          <div style="height: 80px; overflow: auto">
            <div style="height: 300px"></div>
            <p
              id="target"
              style="position: absolute; top: 70px; margin: 0; font: 16px/20px Arial"
            >
              Text
            </p>
          </div>
        </div>
      </div>
    `).actualNode;
    assert.isNull(axe.commons.color.getBackgroundColor(target));
    assert.equal(
      axe.commons.color.incompleteData.get('bgColor'),
      'elmPartiallyObscured'
    );
  });

  it('does not use a negative z-index layer that is below another background', () => {
    const target = axe.testUtils.queryFixture(html`
      <section style="isolation: isolate; position: relative">
        <div
          style="position: absolute; inset: 0; background: #123; z-index: -1"
        ></div>
        <div style="background: #fed"><p id="target">Text</p></div>
      </section>
    `).actualNode;
    const actual = axe.commons.color.getBackgroundColor(target);
    assert.equal(actual?.toHexString(), '#ffeedd');
  });

  it('looks through the transparent parents of a negative z-index element', () => {
    const target = axe.testUtils.queryFixture(html`
      <section style="isolation: isolate; background: #123">
        <div>
          <p id="target" style="position: relative; z-index: -1">Text</p>
        </div>
      </section>
    `).actualNode;
    const actual = axe.commons.color.getBackgroundColor(target);
    assert.equal(actual?.toHexString(), '#112233');
  });

  it('returns null when an opaque parent covers a negative z-index element', () => {
    const target = axe.testUtils.queryFixture(html`
      <section style="isolation: isolate; background: #123">
        <div style="background: #fed">
          <p id="target" style="position: relative; z-index: -1">Text</p>
        </div>
      </section>
    `).actualNode;
    assert.isNull(axe.commons.color.getBackgroundColor(target));
    assert.equal(axe.commons.color.incompleteData.get('bgColor'), 'bgOverlap');
  });

  describe('of a text with only ancestors behind it', () => {
    const { incompleteData, getBackgroundColor } = axe.commons.color;

    const image = 'background-image: linear-gradient(red, red)';
    const cases = {
      'uses the nearest opaque ancestor': [
        `<div style="background: #123">
           <div id="a" style="background: #fed"><p id="target">Text</p></div>
         </div>`,
        { color: '#ffeedd', bgElms: ['a'], isPlain: true }
      ],
      'uses the background of the element itself': [
        `<div style="background: #123">
           <p id="target" style="background: #fed">Text</p>
         </div>`,
        { color: '#ffeedd', bgElms: ['target'], isPlain: true }
      ],
      'blends one transparent background with the opaque one below it': [
        `<div id="a" style="background: #123">
           <div id="b" style="background: rgb(255 255 255 / 0.5)">
             <p id="target">Text</p>
           </div>
         </div>`,
        { color: '#889199', bgElms: ['b', 'a'], isPlain: true }
      ],
      'blends two transparent backgrounds': [
        `<div id="a" style="background: #123">
           <div id="b" style="background: rgb(255 255 255 / 0.5)">
             <p id="target" style="background: rgb(0 0 0 / 0.5)">Text</p>
           </div>
         </div>`,
        { color: '#44494d', bgElms: ['target', 'b', 'a'], isPlain: false }
      ],
      'returns null for an image below a transparent background': [
        `<div id="a" style="${image}">
           <div id="b" style="background: rgb(255 255 255 / 0.5)">
             <p id="target">Text</p>
           </div>
         </div>`,
        { color: null, bgElms: ['b', 'a'], reason: 'bgGradient' }
      ],
      'ignores an image below an opaque background': [
        `<div style="${image}">
           <div id="a" style="background: #fed"><p id="target">Text</p></div>
         </div>`,
        { color: '#ffeedd', bgElms: ['a'], isPlain: true }
      ],
      'finds a sibling between the text and its ancestor': [
        `<div style="background: #123; position: relative">
           <div id="a" style="position: absolute; inset: 0; background: #fed"></div>
           <p id="target" style="position: relative">Text</p>
         </div>`,
        { color: '#ffeedd', bgElms: ['a'], isPlain: false }
      ],
      'finds an ancestor that a negative z-index pulls below another one': [
        `<section style="isolation: isolate; background: #123">
           <div id="a" style="background: #fed">
             <div style="position: relative; z-index: -1">
               <p id="target">Text</p>
             </div>
           </div>
         </section>`,
        { color: null, bgElms: ['a'], reason: 'bgOverlap' }
      ],
      'returns null when the text is partly outside of the background': [
        `<div style="background: #123">
           <div id="a" style="background: #fed; height: 20px; width: 60px">
             <p id="target" style="margin: 0; width: 60px; white-space: nowrap">
               ${'Text '.repeat(3)}
             </p>
           </div>
         </div>`,
        { color: null, bgElms: ['a'], reason: 'elmPartiallyObscured' }
      ],
      'ignores a negative z-index of an element that is not positioned': [
        `<div style="background: #fff">
           <div id="a" style="background: #123; z-index: -1">
             <p id="target">Text</p>
           </div>
         </div>`,
        { color: '#112233', bgElms: ['a'], isPlain: true }
      ],
      'does not treat a flex item with a negative z-index as plain': [
        `<div style="background: #fff; display: flex">
           <div style="background: #123; z-index: -1">
             <p id="target">Text</p>
           </div>
         </div>`,
        { color: null, reason: 'bgOverlap', isPlain: false }
      ],
      'does not treat a positioned element with a negative z-index as plain': [
        `<div style="background: #fff; position: relative">
           <div style="background: #123; position: relative; z-index: -1">
             <p id="target">Text</p>
           </div>
         </div>`,
        { color: null, reason: 'bgOverlap', isPlain: false }
      ],
      'applies the opacity of an ancestor': [
        `<div style="background: #fff">
           <div id="a" style="background: #000; opacity: 0.5">
             <p id="target">Text</p>
           </div>
         </div>`,
        { color: '#808080', isPlain: false }
      ]
    };

    Object.entries(cases).forEach(([title, [content, expected]]) => {
      [document.documentElement, fixture].forEach(root => {
        it(`${title} (in the tree of ${root.id || root.localName})`, () => {
          fixture.innerHTML = content;
          axe.setup(root);
          const target = fixture.querySelector('#target');
          const bgElms = [];
          const color = getBackgroundColor(target, bgElms);

          assert.equal(color?.toHexString() ?? null, expected.color);
          if (expected.reason) {
            assert.equal(incompleteData.get('bgColor'), expected.reason);
          }
          if (expected.bgElms) {
            assert.deepEqual(
              bgElms.map(({ id }) => id),
              expected.bgElms
            );
          }
          if ('isPlain' in expected && root !== fixture) {
            const vNode = axe.utils.getNodeFromTree(target);
            assert.equal(!!vNode._hasPlainBackdrop, expected.isPlain);
          }
        });
      });
    });

    it('returns a color of its own for each text', () => {
      fixture.innerHTML = html`
        <div style="background: #fed">
          <p id="first">Text</p>
          <p id="second">Text</p>
        </div>
      `;
      axe.setup(document.documentElement);
      const [first, second] = fixture.querySelectorAll('p');
      getBackgroundColor(first).red = 0;
      assert.equal(getBackgroundColor(second).toHexString(), '#ffeedd');
    });

    it('uses the canvas when nothing is painted', () => {
      document.body.style.background = 'none';
      document.documentElement.style.background = 'none';
      fixture.innerHTML = '<p id="target">Text</p>';
      axe.setup(document.documentElement);
      const target = fixture.querySelector('#target');
      const bgElms = [];
      const color = getBackgroundColor(target, bgElms);
      assert.equal(color.toHexString(), '#ffffff');
      assert.isTrue(bgElms.every(elm => !elm.closest('#fixture')));
    });

    it('uses the background of a root without a size', () => {
      const { body, documentElement: root } = document;
      body.style.cssText = 'background: none; width: 200px';
      root.style.cssText = 'background: #f00; width: 0';
      fixture.innerHTML = '<p id="target">Text</p>';
      axe.setup(root);
      const color = getBackgroundColor(fixture.querySelector('#target'));
      body.style.width = root.style.width = '';
      assert.equal(color.toHexString(), '#ff0000');
    });
  });
});
