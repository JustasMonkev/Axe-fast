describe('color-contrast', () => {
  const html = axe.testUtils.html;
  /** One-line data URL so CSS `url()` is not broken by template newlines */
  const tinyGifDataUri =
    'data:image/gif;base64,R0lGODlhEAAQAMQAAORHHOVSKudfOulrSOp3WOyDZu6QdvCchPGolfO0o/XBs/fNwfjZ0frl3/zy7////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACH5BAkAABAALAAAAAAQABAAAAVVICSOZGlCQAosJ6mu7fiyZeKqNKToQGDsM8hBADgUXoGAiqhSvp5QAnQKGIgUhwFUYLCVDFCrKUE1lBavAViFIDlTImbKC5Gm2hB0SlBCBMQiB0UjIQA7';

  const fixture = document.getElementById('fixture');
  const fixtureSetup = axe.testUtils.fixtureSetup;
  const checkSetup = axe.testUtils.checkSetup;
  const shadowCheckSetup = axe.testUtils.shadowCheckSetup;
  const checkContext = axe.testUtils.MockCheckContext();
  const contrastEvaluate = axe.testUtils.getCheckEvaluate('color-contrast');

  afterEach(() => {
    fixture.innerHTML = '';
    checkContext.reset();
    axe._tree = undefined;
  });

  it('should use an escaped background at the text position in a scroll region', () => {
    const params = checkSetup(html`
      <div style="position: relative; width: 300px; height: 300px">
        <div
          id="backdrop"
          style="position: absolute; top: 0; left: 0; width: 100%; height: 60px; background: #000"
        ></div>
        <div style="overflow: auto; height: 300px">
          <div style="height: 600px">
            <p
              id="target"
              style="position: relative; margin: 10px; color: #fff"
            >
              White text on a black background
            </p>
          </div>
        </div>
      </div>
    `);

    assert.isTrue(contrastEvaluate.apply(checkContext, params));
    assert.equal(checkContext._data.contrastRatio, '21.00');
    assert.equal(checkContext._data.bgColor, '#000000');
  });

  it('passes translucent text just above 4.5 on a translucent background', () => {
    const params = checkSetup(html`
      <div style="background: white">
        <div
          id="target"
          style="background: rgba(102,102,102,.2); color: rgba(68,68,68,.8)"
        >
          First example
        </div>
      </div>
    `);

    assert.isTrue(contrastEvaluate.apply(checkContext, params));
    assert.equal(checkContext._data.contrastRatio, 4.55);
    assert.equal(checkContext._data.fgColor, '#636363');
    assert.equal(checkContext._data.bgColor, '#e0e0e0');
  });

  it('fails translucent text just below 4.5 on a translucent background', () => {
    const params = checkSetup(html`
      <div style="background: white">
        <div
          id="target"
          style="background: rgba(102,102,102,.4); color: rgba(5,5,5,.6)"
        >
          Second example
        </div>
      </div>
    `);

    assert.isFalse(contrastEvaluate.apply(checkContext, params));
    assert.equal(checkContext._data.contrastRatio, 4.45);
    assert.equal(checkContext._data.fgColor, '#515151');
    assert.equal(checkContext._data.bgColor, '#c2c2c2');
  });

  it('does not return undefined when color uses "none"', () => {
    const params = checkSetup(html`
      <div
        id="divundertest"
        style="color: oklch(0.961073 0.000047911 none / 0.2); background-color: black; font-size: 14pt; font-weight: 900;"
      >
        <span id="target" style="font-weight:lighter;">My text</span>
      </div>
    `);

    const expectedRelatedNodes = fixture.querySelector('#divundertest');
    assert.isDefined(contrastEvaluate.apply(checkContext, params));
    assert.deepEqual(checkContext._relatedNodes, [expectedRelatedNodes]);
  });

  it('does not return undefined when background-color uses "none"', () => {
    const params = checkSetup(html`
      <div
        style="color: gray; background-color: oklch(0.961073 0.000047911 none / 0.2); font-size: 14pt; font-weight: 900;"
      >
        <span id="target" style="font-weight:lighter;">My text</span>
      </div>
    `);
    assert.isDefined(contrastEvaluate.apply(checkContext, params));
    assert.deepEqual(checkContext._relatedNodes, []);
  });

  it('should return undefined if cannot handle text-shadow', () => {
    const params = checkSetup(
      '<div id="target" style="background-color: #fff; color:#000; text-shadow: 1px 1px oklch(0.961073 0.000047911 none / 0.2);">My text</div>'
    );

    assert.isUndefined(contrastEvaluate.apply(checkContext, params));
    assert.deepEqual(checkContext._relatedNodes, []);
  });

  it('should use the background of ancestors of a scroll region that is not visible', () => {
    const params = checkSetup(html`
      <div style="background-color: black; height: 100px">
        <div
          style="overflow: auto; height: 40px; visibility: hidden; background-color: white"
        >
          <div
            id="target"
            style="height: 100px; visibility: visible; color: #777"
          >
            My text
          </div>
        </div>
      </div>
    `);

    assert.isTrue(contrastEvaluate.apply(checkContext, params));
  });

  it('should return true for hidden element', () => {
    const params = checkSetup(html`
      <div
        style="color: gray; background-color: white; font-size: 14pt; font-weight: 100;"
      >
        <span id="target" style="font-weight:bolder; opacity: 0;">My text</span>
      </div>
    `);

    assert.isTrue(contrastEvaluate.apply(checkContext, params));
    assert.deepEqual(checkContext._relatedNodes, []);
  });

  it('should return true for child of hidden element', () => {
    const params = checkSetup(html`
      <div
        style="color: gray; background-color: white; font-size: 14pt; font-weight: 100; overflow: scroll; height: 0"
      >
        <span id="target" style="font-weight:bolder">My text</span>
      </div>
    `);

    assert.isTrue(contrastEvaluate.apply(checkContext, params));
    assert.deepEqual(checkContext._relatedNodes, []);
  });

  it('should return the proper values stored in data', () => {
    const params = checkSetup(html`
      <div
        id="parent"
        style="color: black; background-color: white; font-size: 14pt"
      >
        <b id="target">My text</b>
      </div>
    `);
    const white = new axe.commons.color.Color(255, 255, 255, 1);
    const black = new axe.commons.color.Color(0, 0, 0, 1);

    assert.isTrue(contrastEvaluate.apply(checkContext, params));
    assert.equal(checkContext._data.bgColor, white.toHexString());
    assert.equal(checkContext._data.fgColor, black.toHexString());
    assert.equal(checkContext._data.contrastRatio, '21.00');
    assert.equal(checkContext._data.fontWeight, 'bold');
    assert.isAtLeast(parseFloat(checkContext._data.fontSize), 14, 0.5);
    assert.deepEqual(checkContext._relatedNodes, []);
  });

  it('should return true when there is sufficient contrast because of bold tag', () => {
    const params = checkSetup(html`
      <div
        id="parent"
        style="color: gray; background-color: white; font-size: 14pt"
      >
        <b id="target">My text</b>
      </div>
    `);

    assert.isTrue(contrastEvaluate.apply(checkContext, params));
    assert.deepEqual(checkContext._relatedNodes, []);
  });

  it('should return true when there is sufficient contrast because of font weight', () => {
    const params = checkSetup(html`
      <div
        style="color: gray; background-color: white; font-size: 14pt; font-weight: 900"
        id="target"
      >
        <span style="font-weight:lighter">My text</span>
      </div>
    `);

    assert.isTrue(contrastEvaluate.apply(checkContext, params));
    assert.deepEqual(checkContext._relatedNodes, []);
  });

  it('should return false when there is not sufficient contrast because of font weight', () => {
    const params = checkSetup(html`
      <div
        style="color: gray; background-color: white; font-size: 14pt; font-weight: 100"
        id="target"
      >
        <span style="font-weight:bolder">My text</span>
      </div>
    `);

    assert.isFalse(contrastEvaluate.apply(checkContext, params));
    assert.deepEqual(checkContext._relatedNodes, [params[0]]);
  });

  it('should return true when there is sufficient contrast because of font size', () => {
    const params = checkSetup(html`
      <div
        style="color: gray; background-color: white; font-size: 18pt;"
        id="target"
      >
        My text
      </div>
    `);
    assert.isTrue(contrastEvaluate.apply(checkContext, params));
    assert.deepEqual(checkContext._relatedNodes, []);
  });

  it('should return false when there is not sufficient contrast because of font size', () => {
    const params = checkSetup(html`
      <div
        style="color: gray; background-color: white; font-size: 8pt; -webkit-text-size-adjust: none;"
        id="target"
      >
        My text
      </div>
    `);

    assert.isFalse(contrastEvaluate.apply(checkContext, params));
    assert.deepEqual(checkContext._relatedNodes, [params[0]]);
  });

  it('should return true when there is sufficient contrast with explicit transparency', () => {
    const params = checkSetup(html`
      <div id="parent" style="color: white; background-color: white;">
        <span style="color: black; background-color: rgba(0,0,0,0)" id="target"
          >My text</span
        >
      </div>
    `);

    assert.isTrue(contrastEvaluate.apply(checkContext, params));
    assert.deepEqual(checkContext._relatedNodes, []);
  });

  it('should return true when there is sufficient contrast with implicit transparency', () => {
    const params = checkSetup(html`
      <div id="parent" style="color: white; background-color: white;">
        <span style="color: black;" id="target">My text</span>
      </div>
    `);

    assert.isTrue(contrastEvaluate.apply(checkContext, params));
    assert.deepEqual(checkContext._relatedNodes, []);
  });

  it('should return true when there is sufficient contrast', () => {
    const params = checkSetup(html`
      <div style="color: black; background-color: white;" id="target">
        My text
      </div>
    `);

    assert.isTrue(contrastEvaluate.apply(checkContext, params));
    assert.deepEqual(checkContext._relatedNodes, []);
  });

  it.skip('should return true for inline elements with sufficient contrast spanning multiple lines', () => {
    const params = checkSetup(
      '<p>Text oh heyyyy <a href="#" id="target">and here\'s <br>a link</a></p>'
    );
    assert.isTrue(contrastEvaluate.apply(checkContext, params));
    assert.deepEqual(checkContext._relatedNodes, []);
  });

  it('should return undefined for inline elements spanning multiple lines that are overlapped', () => {
    const params = checkSetup(html`
      <div style="position:relative;">
        <div
          style="background-color:rgba(0,0,0,1);position:absolute;width:300px;height:200px;"
        ></div>
        <p>
          Text oh heyyyy <a href="#" id="target">and here's <br />a link</a>
        </p>
      </div>
    `);
    assert.isUndefined(contrastEvaluate.apply(checkContext, params));
    assert.deepEqual(checkContext._relatedNodes, [
      fixture.querySelector('[style*="position:absolute"]')
    ]);
  });

  it('should only add the nearest overlapping elements to the related nodes', () => {
    const layer = '<div class="layer" style="position: absolute">Layer</div>';
    const params = checkSetup(html`
      <div style="position: relative">
        <div id="target">Text</div>
        <div style="position: absolute; top: 0">${layer.repeat(8)}</div>
      </div>
    `);
    assert.isUndefined(contrastEvaluate.apply(checkContext, params));
    assert.deepEqual(
      checkContext._relatedNodes,
      [...[...fixture.querySelectorAll('.layer')].slice(0, 5)].reverse()
    );
  });

  it('should add the elements that differ between lines of text to the related nodes', () => {
    const params = checkSetup(html`
      <div style="position: relative; width: 80px; line-height: 20px">
        <div
          id="behind"
          style="position: absolute; width: 80px; height: 20px; background: #eee"
        ></div>
        <div id="target" style="position: relative">Text on<br />two lines</div>
      </div>
    `);
    assert.isUndefined(contrastEvaluate.apply(checkContext, params));
    assert.equal(checkContext._data.messageKey, 'elmPartiallyObscuring');
    assert.deepEqual(checkContext._relatedNodes, [
      fixture.querySelector('#behind')
    ]);
  });

  it('should return true for truncated inline elements', () => {
    const params = checkSetup(
      '<p>Text oh heyyyy <b id="target" style="display: block;overflow: hidden; text-overflow: ellipsis; white-space: nowrap; width: 100px;">Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed et sollicitudin quam. Fusce mi odio, egestas pulvinar erat eget, vehicula tempus est. Proin vitae ullamcorper velit. Donec sagittis est justo, mattis iaculis arcu facilisis id. Proin pulvinar ornare arcu a fermentum. Quisque et dignissim nulla, sit amet consectetur ipsum. Donec in libero porttitor, dapibus neque imperdiet, aliquam est. Vivamus blandit volutpat fringilla. In mi magna, mollis sit amet imperdiet eu, rutrum ut tellus. Mauris vel condimentum nibh, quis ultricies nisi. Vivamus accumsan quam mauris, id iaculis quam fringilla ac. Curabitur pulvinar dolor ac magna vehicula, non auctor ligula dignissim. Nam ac nibh porttitor, malesuada tortor varius, feugiat turpis. Mauris dapibus, tellus ut viverra porta, ipsum turpis bibendum ligula, at tempor felis ante non libero. Donec dapibus, diam sit amet posuere commodo, magna orci hendrerit ipsum, eu egestas mauris nulla ut ipsum. Sed luctus, orci in fringilla finibus, odio leo porta dolor, eu dignissim risus eros eget erat</b></p>'
    );
    assert.isTrue(contrastEvaluate.apply(checkContext, params));
    assert.deepEqual(checkContext._relatedNodes, []);
  });

  it('should return true for inline elements with sufficient contrast', () => {
    const params = checkSetup(
      '<p>Text oh heyyyy <b id="target">and here\'s bold text</b></p>'
    );
    assert.isTrue(contrastEvaluate.apply(checkContext, params));
    assert.deepEqual(checkContext._relatedNodes, []);
  });

  it('should return false when there is not sufficient contrast between foreground and background', () => {
    const params = checkSetup(html`
      <div style="color: yellow; background-color: white;" id="target">
        My text
      </div>
    `);

    assert.isFalse(contrastEvaluate.apply(checkContext, params));
    assert.deepEqual(checkContext._relatedNodes, [params[0]]);
    assert.deepEqual(checkContext._data.messageKey, null);
  });

  it('should ignore position:fixed elements above the target', () => {
    const params = checkSetup(html`
      <div style="background-color: #e5f1e5;" id="background">
        <div
          style="width:100%; position:fixed; top:0; height:50px; background: #F0F0F0; z-index: 200; color:#fff"
        >
          header
        </div>
        <div style="height: 6000px;"></div>
        stuff
        <span id="target" style="color: rgba(91, 91, 90, 0.7)"
          >This is some text</span
        >
        <div style="height: 6000px;"></div>
      </div>
    `);
    const expectedRelatedNodes = fixture.querySelector('#background');
    assert.isFalse(contrastEvaluate.apply(checkContext, params));
    assert.deepEqual(checkContext._relatedNodes, [expectedRelatedNodes]);
  });

  it('should ignore position:fixed elements directly above the target', () => {
    const params = checkSetup(html`
      <div style="background-color: #e5f1e5;" id="background">
        <div
          style="width:100%; position:fixed; top:0; height:400px; background: #F0F0F0; z-index: 200; color:#fff"
        >
          header
        </div>
        <div style="height: 10px;"></div>
        stuff
        <span id="target" style="color: rgba(91, 91, 90, 0.7)"
          >This is some text</span
        >
        <div style="height: 10px;"></div>
      </div>
    `);
    const expectedRelatedNodes = fixture.querySelector('#background');
    assert.isFalse(contrastEvaluate.apply(checkContext, params));
    assert.deepEqual(checkContext._relatedNodes, [expectedRelatedNodes]);
  });

  it('should find contrast issues on position:fixed elements', () => {
    const params = checkSetup(html`
      <div style="background-color: #e5f1e5;" id="background">
        <div
          style="width:100%; position:fixed; top:0; height:50px; background: #F0F0F0; z-index: 200; color:#fff"
          id="target"
        >
          header
        </div>
        <div style="height: 6000px;"></div>
        stuff
        <span style="color: rgba(91, 91, 90, 0.7)">This is some text</span>
        <div style="height: 6000px;"></div>
      </div>
    `);
    assert.isFalse(contrastEvaluate.apply(checkContext, params));
    assert.deepEqual(checkContext._relatedNodes, [params[0]]);
  });

  it('should return undefined for background-image elements', () => {
    const params = checkSetup(html`
      <div
        id="background"
        style="background:url(${tinyGifDataUri}) no-repeat left center; padding: 5px 0 5px 25px;"
      >
        <p id="target">Text 1</p>
      </div>
    `);

    assert.isUndefined(contrastEvaluate.apply(checkContext, params));
    assert.isUndefined(checkContext._data.bgColor);
    assert.equal(checkContext._data.contrastRatio, 0);
    assert.equal(checkContext._data.messageKey, 'bgImage');
  });

  it('should return undefined for background-gradient elements', () => {
    const params = checkSetup(html`
      <div
        id="background"
        style="background-image:linear-gradient(red, orange);"
      >
        <p id="target">Text 2</p>
      </div>
    `);

    assert.isUndefined(contrastEvaluate.apply(checkContext, params));
    assert.isUndefined(checkContext._data.bgColor);
    assert.equal(checkContext._data.messageKey, 'bgGradient');
    assert.equal(checkContext._data.contrastRatio, 0);
  });

  it('should return undefined for elements on a masked background', () => {
    const params = checkSetup(html`
      <div style="position: relative; background: #262626; color: #e5e5e5;">
        <div
          style="position: absolute; inset: 0; background: #2fb344;
          mask-image: linear-gradient(to right, #000 3px, transparent 3px);
          -webkit-mask-image: linear-gradient(to right, #000 3px, transparent 3px);"
        ></div>
        <p id="target" style="position: relative;">Text 3</p>
      </div>
    `);

    assert.isUndefined(contrastEvaluate.apply(checkContext, params));
    assert.isUndefined(checkContext._data.bgColor);
    assert.equal(checkContext._data.messageKey, 'bgMask');
    assert.equal(checkContext._data.contrastRatio, 0);
  });

  it('should return undefined when there are elements overlapping', done => {
    // Give Edge time to scroll... :/
    setTimeout(() => {
      const params = checkSetup(html`
        <div
          style="color: black; background-color: white; width: 200px; height: 100px; position: relative;"
          id="target"
        >
          My text
          <div
            style="position: absolute; top:0; left: 0; background-color: white; width: 100%; height: 100%;"
          ></div>
        </div>
      `);

      const result = contrastEvaluate.apply(checkContext, params);
      assert.isUndefined(result);
      assert.equal(checkContext._data.messageKey, 'bgOverlap');
      assert.equal(checkContext._data.contrastRatio, 0);
      done();
    }, 10);
  });

  it('should return true when a form wraps mixed content', () => {
    const params = checkSetup(
      '<form id="target"><p>Some text</p><label for="input6">Text</label><input id="input6"></form>'
    );
    assert.isTrue(contrastEvaluate.apply(checkContext, params));
  });

  it('should return true when a label wraps a text input', () => {
    fixtureSetup('<label id="target">My text <input type="text"></label>');
    const target = fixture.querySelector('#target');
    const virtualNode = axe.utils.getNodeFromTree(target);
    const result = contrastEvaluate.call(checkContext, target, {}, virtualNode);
    assert.isTrue(result);
  });

  it("should return true when a label wraps a text input but doesn't overlap", () => {
    const params = checkSetup(html`
      <label id="target">
        My text <input type="text" style="position: absolute; top: 200px;"
      /></label>
    `);
    const result = contrastEvaluate.apply(checkContext, params);
    assert.isTrue(result);
  });

  it('should return true when there is sufficient contrast based on thead', () => {
    const params = checkSetup(
      '<table><thead style="background: #d00d2c"><tr><th id="target" style="color: #fff; padding: .5em">Col 1</th></tr></thead></table>'
    );
    assert.isTrue(contrastEvaluate.apply(checkContext, params));
    assert.deepEqual(checkContext._relatedNodes, []);
  });

  it('should return true when there is sufficient contrast based on tbody', () => {
    const params = checkSetup(
      '<table><tbody style="background: #d00d2c"><tr><td id="target" style="color: #fff; padding: .5em">Col 1</td></tr></tbody></table>'
    );
    assert.isTrue(contrastEvaluate.apply(checkContext, params));
    assert.deepEqual(checkContext._relatedNodes, []);
  });

  it('should return undefined if element overlaps text content', done => {
    // Give Edge time to scroll
    setTimeout(() => {
      const params = checkSetup(html`
        <div
          style="background-color: white; height: 60px; width: 80px; border:1px solid;position: relative;"
        >
          <div
            id="target"
            style="color: white; height: 40px; width: 60px; border:1px solid red;"
          >
            Hi
          </div>
          <div
            style="position: absolute; top: 0; width: 60px; height: 40px;background-color: #000"
          ></div>
        </div>
      `);

      assert.isUndefined(contrastEvaluate.apply(checkContext, params));
      assert.equal(checkContext._data.messageKey, 'bgOverlap');
      assert.equal(checkContext._data.contrastRatio, 0);
      done();
    }, 10);
  });

  it('should return undefined if element has same color as background', () => {
    const params = checkSetup(html`
      <div style="background-color: white;">
        <div style="color:white;" id="target">Text</div>
      </div>
    `);

    assert.isUndefined(contrastEvaluate.apply(checkContext, params));
    assert.equal(checkContext._data.messageKey, 'equalRatio');
    assert.equal(checkContext._data.contrastRatio, 1);
  });

  it('returns relatedNodes with undefined', () => {
    const params = checkSetup(html`
      <div
        id="background"
        style="background:url(${tinyGifDataUri}) no-repeat left center; padding: 5px 0 5px 25px;"
      >
        <p id="target">Text 1</p>
      </div>
    `);

    assert.isUndefined(contrastEvaluate.apply(checkContext, params));
    assert.equal(
      checkContext._relatedNodes[0],
      document.querySelector('#background')
    );
  });

  it('should not error if client rects do not fill entire bounding rect', () => {
    const params = checkSetup(html`
      <pre
        style="overflow-x: auto; background-color: #333"
      ><span id="target" style="color: #000">
      
x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x 
      
x
      
x
      
x
      
x
      
x
      
x
      
x
      
x
      
x
      
x
      
x
      
x
      
x
      
x
      
x
      
x
      
x
      
x
      
x
      
x
      
x
      
x
      
x
      
x
      
x
      
x
      
x
      
x
      
x
      
x
      
x
      
</span></pre>
    `);
    assert.doesNotThrow(() => {
      contrastEvaluate.apply(checkContext, params);
    });
  });

  it('passes for element outside overflow:hidden', () => {
    const params = checkSetup(html`
      <style>
        .container {
          width: 200px;
          height: 200px;
          overflow: hidden;
        }
        .foo * {
          width: 200px;
          height: 200px;
        }
        #target {
          color: #eee;
        }
      </style>
      <div class="container">
        <div class="foo" id="foo">
          <div id="one">hello</div>
          <div id="target">goodbye</div>
        </div>
      </div>
    `);
    assert.isTrue(contrastEvaluate.apply(checkContext, params));
  });

  describe('with pseudo elements', () => {
    it('should return undefined if :before pseudo element has a background color', () => {
      const params = checkSetup(html`
        <style>
          .foo {
            position: relative;
          }
          .foo:before {
            content: '';
            position: absolute;
            width: 100%;
            height: 100%;
            background: red;
          }
        </style>
        <div id="background" class="foo">
          <p id="target" style="#000">Content</p>
        </div>
      `);

      assert.isUndefined(contrastEvaluate.apply(checkContext, params));
      assert.deepEqual(checkContext._data, {
        fontSize: '12.0pt (16px)',
        fontWeight: 'normal',
        messageKey: 'pseudoContent',
        expectedContrastRatio: '4.5:1'
      });
      assert.equal(
        checkContext._relatedNodes[0],
        document.querySelector('#background')
      );
    });

    it('should return undefined if :after pseudo element has a background color', () => {
      const params = checkSetup(html`
        <style>
          .foo {
            position: relative;
          }
          .foo:after {
            content: '';
            position: absolute;
            width: 100%;
            height: 100%;
            background: red;
          }
        </style>
        <div id="background" class="foo">
          <p id="target" style="#000">Content</p>
        </div>
      `);

      assert.isUndefined(contrastEvaluate.apply(checkContext, params));
      assert.deepEqual(checkContext._data, {
        fontSize: '12.0pt (16px)',
        fontWeight: 'normal',
        messageKey: 'pseudoContent',
        expectedContrastRatio: '4.5:1'
      });
      assert.equal(
        checkContext._relatedNodes[0],
        document.querySelector('#background')
      );
    });

    it('should return undefined if pseudo element has a background image', () => {
      const params = checkSetup(
        html`<style>
            .foo {
              position: relative;
            }
            .foo:before {
              content: '';
              position: absolute;
              width: 100%;
              height: 100%;
              background: url(${tinyGifDataUri}) no-repeat left center;
            }
          </style>
          <div id="background" class="foo">
            <p id="target" style="color:#000">Content</p>
          </div>`
      );

      assert.isUndefined(contrastEvaluate.apply(checkContext, params));
      assert.deepEqual(checkContext._data, {
        fontSize: '12.0pt (16px)',
        fontWeight: 'normal',
        messageKey: 'pseudoContent',
        expectedContrastRatio: '4.5:1'
      });
      assert.equal(
        checkContext._relatedNodes[0],
        document.querySelector('#background')
      );
    });

    it('should not return undefined if pseudo element has no content', () => {
      const params = checkSetup(html`
        <style>
          .foo {
            position: relative;
          }
          .foo:before {
            position: absolute;
            width: 100%;
            height: 100%;
            background: red;
          }
        </style>
        <div id="background" class="foo">
          <p id="target" style="#000">Content</p>
        </div>
      `);

      assert.isTrue(contrastEvaluate.apply(checkContext, params));
    });

    it('should not return undefined if pseudo element is not absolutely positioned no content', () => {
      const params = checkSetup(html`
        <style>
          .foo {
            position: relative;
          }
          .foo:before {
            content: '';
            width: 100%;
            height: 100%;
            background: red;
          }
        </style>
        <div id="background" class="foo">
          <p id="target" style="#000">Content</p>
        </div>
      `);

      assert.isTrue(contrastEvaluate.apply(checkContext, params));
    });

    it('should return undefined if pseudo element is fixed', () => {
      const params = checkSetup(html`
        <style>
          .foo:before {
            content: '';
            position: fixed;
            inset: 0;
            z-index: -1;
            background: #024;
          }
        </style>
        <div id="background" class="foo">
          <p id="target" style="color: #ddd">Content</p>
        </div>
      `);

      assert.isUndefined(contrastEvaluate.apply(checkContext, params));
      assert.equal(checkContext._data.messageKey, 'pseudoContent');
      assert.equal(
        checkContext._relatedNodes[0],
        document.querySelector('#background')
      );
    });

    it('should not return undefined if a fixed pseudo element is fully transparent', () => {
      const params = checkSetup(html`
        <style>
          .foo:before {
            content: '';
            position: fixed;
            inset: 0;
            opacity: 0;
            background: #024;
          }
        </style>
        <div class="foo" style="background: #fff">
          <p id="target" style="color: #ddd">Content</p>
        </div>
      `);

      assert.isFalse(contrastEvaluate.apply(checkContext, params));
    });

    describe('fixed behind or over the page', () => {
      function setup(pseudoStyle, cardStyle, parentStyle = '') {
        return checkSetup(html`
          <style>
            .foo:before {
              content: '';
              position: fixed;
              inset: 0;
              background: #024;
              ${pseudoStyle}
            }
          </style>
          <div class="foo" style="${parentStyle}">
            <div style="${cardStyle}">
              <p id="target" style="color: #767676">Content</p>
            </div>
          </div>
        `);
      }

      it('should not return undefined if an opaque background covers the pseudo element', () => {
        [
          ['z-index: -1', 'background: #eee'],
          ['', 'background: #eee; position: relative'],
          ['z-index: -1', 'background: #eee', 'isolation: isolate'],
          [
            'transform: translateZ(0)',
            'background: #eee; position: relative',
            'display: contents'
          ]
        ].forEach(([pseudoStyle, cardStyle, parentStyle]) => {
          const params = setup(pseudoStyle, cardStyle, parentStyle);
          const actual = contrastEvaluate.apply(checkContext, params);
          assert.isFalse(actual, cardStyle);
        });
      });

      it('should return undefined if the background does not cover the pseudo element', () => {
        [
          ['', 'background: #eee'],
          ['z-index: -1', 'background: #eee8'],
          ['z-index: -1', '', 'background: #eee; isolation: isolate'],
          ['z-index: -1', 'background: #eee; opacity: 0.5'],
          ['z-index: -1', 'background: #eee; position: relative; z-index: -2']
        ].forEach(([pseudoStyle, cardStyle, parentStyle]) => {
          const params = setup(pseudoStyle, cardStyle, parentStyle);
          const actual = contrastEvaluate.apply(checkContext, params);
          assert.isUndefined(actual, cardStyle);
          assert.equal(checkContext._data.messageKey, 'pseudoContent');
        });
      });

      it('should return undefined if only a parent of the pseudo element is positioned', () => {
        const params = checkSetup(html`
          <style>
            .foo:before {
              content: '';
              position: fixed;
              inset: 0;
              background: #024;
            }
          </style>
          <div style="position: relative">
            <div class="foo">
              <p id="target" style="background: #eee; color: #767676">
                Content
              </p>
            </div>
          </div>
        `);
        assert.isUndefined(contrastEvaluate.apply(checkContext, params));
      });

      describe('with a wrapper that makes its own layer', () => {
        const layerStyles = [
          'translate: 0 1px',
          'will-change: opacity, filter',
          'contain: layout style',
          'view-transition-name: foo',
          'animation: pseudo-fade 1ms both'
        ];
        function setupLayer(pseudoStyle, layerStyle, cardStyle) {
          const params = checkSetup(html`
            <style>
              @keyframes pseudo-fade {
                from {
                  opacity: 0;
                }
              }
              #fixture:after {
                content: '';
                position: fixed;
                inset: 0;
                background: #024;
                ${pseudoStyle}
              }
            </style>
            <div style="${layerStyle}">
              <div style="background: #eee; ${cardStyle}">
                <p id="target" style="color: #767676">Content</p>
              </div>
            </div>
          `);
          document.getAnimations().forEach(animation => animation.finish());
          return params;
        }

        it('should return undefined if the pseudo element is above the layer', () => {
          layerStyles.forEach(layerStyle => {
            const params = setupLayer(
              'z-index: 1',
              layerStyle,
              'position: relative; z-index: 9'
            );
            const actual = contrastEvaluate.apply(checkContext, params);
            assert.isUndefined(actual, layerStyle);
            assert.equal(checkContext._data.messageKey, 'pseudoContent');
          });
        });

        it('should not return undefined if the pseudo element is below the layer', () => {
          layerStyles.forEach(layerStyle => {
            const params = setupLayer('z-index: -1', layerStyle);
            const actual = contrastEvaluate.apply(checkContext, params);
            assert.isFalse(actual, layerStyle);
          });
        });
      });

      it('should add up the visible parts of two pseudo elements', () => {
        [
          ['', undefined],
          ['z-index: -1', false]
        ].forEach(([afterStyle, expected]) => {
          const params = checkSetup(html`
            <style>
              .foo:before,
              .foo:after {
                content: '';
                position: fixed;
                top: 0;
                left: 0;
                width: 36px;
                height: 100%;
                background: #024;
              }
              .foo:after {
                left: 172px;
                ${afterStyle}
              }
            </style>
            <div
              class="foo"
              style="position: absolute; left: 0; width: 200px; background: #eee"
            >
              <p id="target" style="color: #767676">Content</p>
            </div>
          `);
          const actual = contrastEvaluate.apply(checkContext, params);
          assert.equal(actual, expected, afterStyle);
        });
      });

      it('should return undefined if a faint pseudo element has a strong shadow or border', () => {
        ['box-shadow: inset 0 0 200px 60px #000', 'border: 50px solid'].forEach(
          style => {
            const params = setup(
              `z-index: 9; background: #00000005; ${style}`,
              'background: #ddd'
            );
            const actual = contrastEvaluate.apply(checkContext, params);
            assert.isUndefined(actual, style);
          }
        );
      });

      it('should only return undefined if the color of a pseudo element behind the text can change the result', () => {
        [
          ['background: #ddd', false],
          ['background: #fff', undefined],
          ['background: #000', undefined],
          ['background: #024', undefined],
          ['background: linear-gradient(#ddd, #ddd)', undefined],
          ['background: #ddd; mix-blend-mode: difference', undefined],
          ['background: #ddd; filter: invert(1)', undefined]
        ].forEach(([style, expected]) => {
          const params = setup(
            `z-index: -1; ${style}`,
            '',
            'background: #eee; isolation: isolate'
          );
          const actual = contrastEvaluate.apply(checkContext, params);
          assert.equal(actual, expected, style);
        });
      });

      it('should not return undefined if a faint pseudo element is behind text that is almost as light as its background', () => {
        const params = setup(
          'z-index: -1; background: #00000005',
          '',
          'background: #777; isolation: isolate'
        );
        assert.isFalse(contrastEvaluate.apply(checkContext, params));
      });

      it('should return true if the text passes with and without the pseudo element behind it', () => {
        [
          ['', '', true],
          ['z-index: 0', '', undefined],
          ['z-index: 0', 'position: relative', true],
          ['', 'color: #222b', true],
          ['background: #aaa', 'color: #222b', undefined],
          ['', 'text-shadow: 0 0 9px #fff', undefined],
          ['', 'background: #fff8', undefined],
          ['', 'opacity: 0.9', undefined],
          ['', 'filter: brightness(0.5)', undefined],
          ['', 'mix-blend-mode: multiply', undefined]
        ].forEach(([pseudoStyle, textStyle, expected]) => {
          const params = checkSetup(html`
            <style>
              .foo:before {
                content: '';
                position: fixed;
                inset: 0;
                z-index: -1;
                background: #ddd;
                ${pseudoStyle}
              }
            </style>
            <div class="foo" style="background: #fff; isolation: isolate">
              <p id="target" style="color: #000; ${textStyle}">Content</p>
            </div>
          `);
          const actual = contrastEvaluate.apply(checkContext, params);
          assert.equal(actual, expected, `${pseudoStyle} ${textStyle}`);
        });
      });

      it('should add up the colors of the pseudo elements behind the text', () => {
        [
          ['#eee', '#ddd', true],
          ['#0000004d', 'none', true],
          ['#0000004d', '#0000004d', undefined]
        ].forEach(([before, after, expected]) => {
          const params = checkSetup(html`
            <style>
              .foo:before,
              .foo:after {
                content: '';
                position: fixed;
                inset: 0;
                z-index: -1;
                background: ${before};
              }
              .foo:after {
                background: ${after};
              }
            </style>
            <div class="foo" style="background: #fff; isolation: isolate">
              <p id="target" style="color: #222">Content</p>
            </div>
          `);
          const actual = contrastEvaluate.apply(checkContext, params);
          assert.equal(actual, expected, `${before} ${after}`);
        });
      });

      it('should only return undefined if a faint pseudo element can change the result', () => {
        const pseudoStyle = 'z-index: 9; opacity: 0.03';
        [
          ['#ddd', false],
          ['#fff', undefined],
          ['#000', undefined],
          ['#222', false]
        ].forEach(([color, expected]) => {
          const params = setup(pseudoStyle, `background: ${color}`);
          const actual = contrastEvaluate.apply(checkContext, params);
          assert.equal(actual, expected, color);
        });
      });
    });

    describe('fixed in one part of the window', () => {
      function setup(pseudoStyle, textTop = '100px', parentStyle = '') {
        return checkSetup(html`
          <style>
            .foo:before {
              content: '';
              position: fixed;
              inset: 0;
              background: #024;
              ${pseudoStyle}
            }
          </style>
          <div class="foo" style="background: #fff; ${parentStyle}">
            <p
              id="target"
              style="color: #ddd; position: absolute; top: ${textTop}"
            >
              Content
            </p>
          </div>
        `);
      }

      it('should not return undefined if the pseudo element is away from the text', () => {
        const params = setup('height: 4px');
        assert.isFalse(contrastEvaluate.apply(checkContext, params));
      });

      it('should return undefined if the pseudo element is behind the text', () => {
        const params = setup('top: 90px; height: 80px');
        assert.isUndefined(contrastEvaluate.apply(checkContext, params));
      });

      it('should return undefined if the text scrolls over a full-page pseudo element', () => {
        const params = setup('', '6000px');
        assert.isUndefined(contrastEvaluate.apply(checkContext, params));
      });

      it('should not return undefined if text further down the page only scrolls past the pseudo element', () => {
        ['height: 4px', 'top: auto; height: 40px'].forEach(style => {
          const params = setup(style, '6000px');
          const actual = contrastEvaluate.apply(checkContext, params);
          assert.isFalse(actual, style);
        });
      });

      it('should not return undefined if a transform moves the pseudo element away from the text', () => {
        [
          'transform: translateX(-100%)',
          'translate: -100%',
          'scale: 0 1',
          'transform: rotate(180deg); transform-origin: 0 0',
          'height: 4px; transform: translateZ(0)'
        ].forEach(style => {
          const actual = contrastEvaluate.apply(checkContext, setup(style));
          assert.isFalse(actual, style);
        });
      });

      it('should return undefined if a transformed pseudo element is behind the text', () => {
        [
          'transform: translateZ(0)',
          'inset: 100% auto auto 100%; width: 100%; height: 100%; translate: -100% -100%',
          'inset: 0 auto auto 0; width: 20px; height: 20px; scale: 100',
          'height: 60px; translate: 0 100px',
          'rotate: 180deg'
        ].forEach(style => {
          const actual = contrastEvaluate.apply(checkContext, setup(style));
          assert.isUndefined(actual, style);
          assert.equal(checkContext._data.messageKey, 'pseudoContent');
        });
      });

      it('should return undefined if the place of the pseudo element is unknown', () => {
        [
          'rotate: x 180deg',
          'transform: perspective(500px) translateZ(10px)',
          'translate: calc(1% + 1px)',
          'offset-path: path("M600 300h1"); offset-rotate: 0deg'
        ].forEach(style => {
          const actual = contrastEvaluate.apply(checkContext, setup(style));
          assert.isUndefined(actual, style);
        });
      });

      it('should not return undefined if the pseudo element is not fixed to the window', () => {
        const params = setup('', '100px', 'transform: translateX(0)');
        assert.isFalse(contrastEvaluate.apply(checkContext, params));
      });

      it('should use the place of the pseudo element in an element that contains fixed elements', () => {
        const page =
          'position: absolute; top: 200px; width: 300px; height: 400px;';
        [
          ['', 'transform: translateX(0)', undefined],
          ['top: 90px; height: 80px', 'will-change: transform', undefined],
          ['height: 4px', 'transform: translateX(0)', false],
          ['translate: -100%', 'filter: blur(0)', false],
          ['', 'transform: scale(0.5)', undefined],
          ['', 'rotate: 180deg', undefined],
          ['top: 90px; height: 80px', 'rotate: 180deg', undefined],
          ['height: 4px', 'rotate: 180deg', false],
          ['height: 4px', 'transform: scale(0.5)', false]
        ].forEach(([pseudoStyle, parentStyle, expected]) => {
          const params = setup(pseudoStyle, '100px', page + parentStyle);
          const actual = contrastEvaluate.apply(checkContext, params);
          assert.equal(actual, expected, `${pseudoStyle} ${parentStyle}`);
        });
      });

      it('should use the place of the pseudo element if the text is outside the element that contains it', () => {
        [
          ['top: 300px; height: 40px', '', false],
          ['top: 90px; height: 80px', '', undefined],
          ['top: 300px; height: 40px', 'height: 20px', false],
          ['top: 300px; height: 40px', 'height: 50px; overflow: auto', false],
          ['top: 90px; height: 80px', 'height: 50px; overflow: auto', undefined]
        ].forEach(([pseudoStyle, parentStyle, expected]) => {
          const params = setup(
            `width: 300px; ${pseudoStyle}`,
            '100px',
            `transform: translateX(0); ${parentStyle}`
          );
          const actual = contrastEvaluate.apply(checkContext, params);
          assert.equal(actual, expected, `${pseudoStyle} ${parentStyle}`);
        });
      });

      it('should return undefined if the text can scroll over the pseudo element inside the element that contains it', () => {
        const params = checkSetup(html`
          <style>
            .foo:before {
              content: '';
              position: fixed;
              inset: 0;
              z-index: -1;
              background: #024;
            }
          </style>
          <div class="foo" style="transform: translateX(0)">
            <div style="height: 100px; overflow: auto">
              <p id="target" style="color: #ddd; margin: 500px 0">Content</p>
            </div>
          </div>
        `);
        assert.isUndefined(contrastEvaluate.apply(checkContext, params));
      });

      it('should use the scroll position of an element that contains fixed elements', () => {
        [
          ['top: 400px; height: 40px', undefined],
          ['top: 100px; height: 40px', false]
        ].forEach(([pseudoStyle, expected]) => {
          const params = setup(
            pseudoStyle,
            '400px',
            'transform: translateX(0); height: 200px; overflow: auto'
          );
          document.querySelector('.foo').scrollTop = 300;
          const actual = contrastEvaluate.apply(checkContext, params);
          assert.equal(actual, expected, pseudoStyle);
        });
      });

      it('should not use form controls that are named like a property', () => {
        const params = checkSetup(html`
          <style>
            form:before {
              content: '';
              position: fixed;
              inset: 0;
              z-index: -1;
              background: #024;
            }
          </style>
          <form style="transform: translateX(0)">
            <input name="clientTop" hidden />
            <input name="scrollTop" hidden />
            <input name="currentCSSZoom" hidden />
            <p id="target" style="color: #ddd">Content</p>
          </form>
        `);
        assert.isUndefined(contrastEvaluate.apply(checkContext, params));
      });

      it('should use the zoom of the page', () => {
        const params = setup('top: 90px; height: 80px', '100px', 'zoom: 2');
        assert.isUndefined(contrastEvaluate.apply(checkContext, params));
      });
    });

    describe('in a grid', () => {
      function setup(pseudoPlacement, itemPlacement, gridStyle = '') {
        return checkSetup(html`
          <style>
            .foo {
              display: grid;
              grid-template: 100px auto / 1fr 1fr;
              background: #fff;
              ${gridStyle}
            }
            .foo:before {
              content: '';
              background: #024;
              ${pseudoPlacement}
            }
            .foo p {
              ${itemPlacement}
            }
          </style>
          <div id="background" class="foo">
            <p><span id="target" style="color: #ddd">Content</span></p>
          </div>
        `);
      }

      it('should return undefined if the pseudo element and the item have a set place', () => {
        const params = setup('grid-area: 1 / 1 / 2 / -1', 'grid-area: 1 / 1');
        const actual = contrastEvaluate.apply(checkContext, params);
        assert.isUndefined(actual);
        assert.equal(checkContext._data.messageKey, 'pseudoContent');
        assert.equal(
          checkContext._relatedNodes[0],
          document.querySelector('#background')
        );
      });

      it('should return undefined if only the end lines are set', () => {
        const params = setup(
          'grid-row-end: 2; grid-column: span 2 / -1',
          'grid-area: 1 / 1'
        );
        assert.isUndefined(contrastEvaluate.apply(checkContext, params));
      });

      it('should return undefined if the pseudo element and the item share a cell', () => {
        [
          ['grid-area: 1 / 1 / 2 / -1', 'grid-area: 1 / 2'],
          ['grid-area: 1 / 1 / 2 / span 2', 'grid-area: 1 / 2'],
          ['grid-area: 1 / 3 / 2 / 1', 'grid-area: 1 / 2'],
          ['grid-area: stack', 'grid-area: stack']
        ].forEach(([pseudoPlacement, itemPlacement]) => {
          const params = setup(pseudoPlacement, itemPlacement);
          const actual = contrastEvaluate.apply(checkContext, params);
          assert.isUndefined(actual, pseudoPlacement);
        });
      });

      it('should not return undefined if the pseudo element is in another cell', () => {
        [
          ['grid-area: 1 / 1', 'grid-area: 1 / 2'],
          ['grid-area: 1 / 1', 'grid-area: 2 / 1'],
          ['grid-area: 1 / 1', 'grid-area: 1 / -2'],
          [
            'grid-area: icon',
            'grid-area: text',
            'grid-template-areas: "icon text"'
          ]
        ].forEach(([pseudoPlacement, itemPlacement, gridStyle]) => {
          const params = setup(pseudoPlacement, itemPlacement, gridStyle);
          const actual = contrastEvaluate.apply(checkContext, params);
          assert.isFalse(actual, itemPlacement);
        });
      });

      it('should find the cells of named areas and lines', () => {
        const areas = 'grid-template-areas: "foo bar" "foo baz"';
        const edges =
          'grid-template-columns: [full-start] 9px [main-start] 1fr [main-end] 9px [full-end]';
        const columns = 'grid-template-columns: repeat(3, [col] 1fr) [last]';
        [
          [areas, 'foo', '1 / 1', undefined],
          [areas, 'foo', '2 / 1', undefined],
          [areas, 'foo', '1 / 2', false],
          [areas, '1 / 2', 'bar', undefined],
          [areas, '2 / 1 / 3 / -1', 'baz', undefined],
          [areas, 'bar', 'baz', false],
          [areas, 'foo-start / bar-start', '1 / 2', undefined],
          [edges, '1 / full', '1 / main', undefined],
          [edges, '1 / full-start / 2 / main-start', '1 / main', false],
          [columns, '1 / 2 col', '1 / 2', undefined],
          [columns, '1 / 2 col', '1 / 3', false],
          [columns, '1 / -1 col', '1 / 3', undefined],
          [columns, '1 / -9 col / 2 / 2', '1 / 1', undefined],
          [columns, '1 / span 2 / 2 / 2', '1 / -9 col', undefined],
          [columns, '1 / 1 / 2 / span 2 col', '1 / 2', undefined],
          [columns, '1 / 1 / 2 / span last', '1 / 3', undefined],
          [columns, '1 / span 2 col / 2 / last', '1 / 1', false],
          [columns, '1 / span 2 col / 2 / last', '1 / 2', undefined]
        ].forEach(([gridStyle, pseudoArea, itemArea, expected]) => {
          const params = setup(
            `grid-area: ${pseudoArea}`,
            `grid-area: ${itemArea}`,
            gridStyle
          );
          const actual = contrastEvaluate.apply(checkContext, params);
          const message = `${gridStyle}: ${pseudoArea} and ${itemArea}`;
          assert.equal(actual, expected, message);
        });
      });

      it('should place names that the grid does not have after its last line', () => {
        [
          ['icon', 'text', undefined],
          ['icon', '1 / 1', false],
          ['1 / 1 / 2 / icon', '1 / 2', undefined],
          ['1 / 1', 'text', false]
        ].forEach(([pseudoArea, itemArea, expected]) => {
          const params = setup(
            `grid-area: ${pseudoArea}`,
            `grid-area: ${itemArea}`
          );
          const actual = contrastEvaluate.apply(checkContext, params);
          assert.equal(actual, expected, `${pseudoArea} and ${itemArea}`);
        });
      });

      it('should return undefined if the lines of a subgrid are unknown', () => {
        const params = checkSetup(html`
          <style>
            .foo {
              display: grid;
              grid-template-columns: subgrid;
              grid-column: 1 / -1;
            }
            .foo:before {
              content: '';
              background: #024;
              grid-area: 1 / 1 / 2 / -1;
            }
          </style>
          <div style="display: grid; grid-template-columns: 1fr 1fr 1fr">
            <div class="foo">
              <p id="target" style="color: #ddd; grid-area: 1 / 3">Content</p>
            </div>
          </div>
        `);
        assert.isUndefined(contrastEvaluate.apply(checkContext, params));
      });

      it('should count all columns up to -1 if the grid adds columns after it', () => {
        [
          ['1 / 1', undefined],
          ['1 / 2', undefined],
          ['1 / 3', false]
        ].forEach(([itemArea, expected]) => {
          const params = setup(
            'grid-area: 1 / 1 / 2 / -1',
            `grid-area: ${itemArea}`,
            'grid-template-columns: 90px 90px; grid-auto-columns: 90px'
          );
          params[2].actualNode
            .closest('.foo')
            .insertAdjacentHTML(
              'beforeend',
              '<b style="grid-area: 1 / 3">Other</b>'
            );
          const actual = contrastEvaluate.apply(checkContext, params);
          assert.equal(actual, expected, itemArea);
        });
      });

      it('should not count columns that the grid adds for an item as part of 1 / -1', () => {
        const params = setup(
          'grid-area: 1 / 1 / 2 / -1',
          'grid-area: 1 / 2',
          'grid-template-columns: none'
        );
        assert.isFalse(contrastEvaluate.apply(checkContext, params));
      });

      it('should not return undefined if the pseudo element has no set place', () => {
        ['', 'grid-row: 1', 'grid-area: 1 / span 2'].forEach(placement => {
          const params = setup(placement, 'grid-area: 1 / 1');
          const actual = contrastEvaluate.apply(checkContext, params);
          assert.isFalse(actual, placement);
        });
      });

      it('should not return undefined if the item has its own background', () => {
        const params = setup(
          'grid-area: 1 / 1',
          'grid-area: 1 / 1; background: #fff'
        );
        assert.isFalse(contrastEvaluate.apply(checkContext, params));
      });

      it('should only return undefined if the pseudo element is above the background of the item', () => {
        const buttonStyle =
          '} .foo span { display: inline-block; background: #fff';
        [
          ['filter: saturate(1.2)', 'background: #fff', undefined],
          ['will-change: transform', 'background: #fff', undefined],
          ['order: 1', 'background: #fff', undefined],
          ['order: 1', buttonStyle, undefined],
          ['', 'background: #fff; order: -1', undefined],
          ['', buttonStyle, false],
          ['order: -1', 'background: #fff', false],
          ['filter: saturate(1.2)', 'background: #fff; z-index: 1', false]
        ].forEach(([pseudoStyle, itemStyle, expected]) => {
          const params = setup(
            `grid-area: 1 / 1; ${pseudoStyle}`,
            `grid-area: 1 / 1; ${itemStyle}`
          );
          const actual = contrastEvaluate.apply(checkContext, params);
          assert.equal(actual, expected, `${pseudoStyle} ${itemStyle}`);
        });
      });

      it('should look past elements without a box between the grid and the item', () => {
        [
          ['.foo:before', '1 / 1', undefined],
          ['.wrapper:before', '1 / 1', undefined],
          ['.foo:before', '1 / 2', false],
          ['.wrapper:before', '1 / 2', false]
        ].forEach(([pseudo, itemArea, expected]) => {
          const params = checkSetup(html`
            <style>
              .foo {
                display: grid;
                grid-template-columns: 1fr 1fr;
              }
              .wrapper {
                display: contents;
              }
              ${pseudo} {
                content: '';
                background: #024;
                grid-area: 1 / 1;
              }
            </style>
            <div class="foo">
              <div class="wrapper">
                <p id="target" style="color: #ddd; grid-area: ${itemArea}">
                  Content
                </p>
              </div>
            </div>
          `);
          const actual = contrastEvaluate.apply(checkContext, params);
          assert.equal(actual, expected, `${pseudo} ${itemArea}`);
        });
      });

      it('should only return undefined if the color of the pseudo element can change the result', () => {
        [
          ['#eee', '#222', true],
          ['#eee', '#ddd', false],
          ['#000', '#222', undefined]
        ].forEach(([pseudoColor, textColor, expected]) => {
          const params = setup(
            `grid-area: 1 / 1; background: ${pseudoColor}`,
            `grid-area: 1 / 1; color: ${textColor}`
          );
          params[0].style.color = 'inherit';
          const actual = contrastEvaluate.apply(checkContext, params);
          assert.equal(actual, expected, `${textColor} on ${pseudoColor}`);
        });
      });

      it('should compare the background of an item with the pseudo element of an element without a box', () => {
        [
          ['.wrapper:before', '', false],
          ['.wrapper:before', 'order: -1', undefined],
          ['.wrapper:after', '', undefined],
          ['.wrapper:after', 'order: 1', false]
        ].forEach(([pseudo, itemStyle, expected]) => {
          const params = checkSetup(html`
            <style>
              .foo {
                display: grid;
              }
              .wrapper {
                display: contents;
              }
              ${pseudo} {
                content: '';
                background: #024;
                grid-area: 1 / 1;
              }
              .foo p {
                grid-area: 1 / 1;
                background: #fff;
                color: #ddd;
              }
            </style>
            <div class="foo">
              <div class="wrapper">
                <div style="display: contents; order: -1">
                  <p style="${itemStyle}"><span id="target">Content</span></p>
                </div>
              </div>
            </div>
          `);
          const actual = contrastEvaluate.apply(checkContext, params);
          assert.equal(actual, expected, `${pseudo} ${itemStyle}`);
        });
      });

      it('should not return undefined if the item has no set place', () => {
        const params = setup('grid-area: 1 / 1', '');
        assert.isFalse(contrastEvaluate.apply(checkContext, params));
      });
    });

    it('should not return undefined if pseudo element is has zero dimension', () => {
      const params = checkSetup(html`
        <style>
          .foo {
            position: relative;
          }
          .foo:before {
            content: '';
            position: absolute;
            width: 0;
            height: 100%;
            background: red;
          }
        </style>
        <div id="background" class="foo">
          <p id="target" style="#000">Content</p>
        </div>
      `);

      assert.isTrue(contrastEvaluate.apply(checkContext, params));
    });

    it("should not return undefined if pseudo element doesn't have a background", () => {
      const params = checkSetup(html`
        <style>
          .foo {
            position: relative;
          }
          .foo:before {
            content: '';
            position: absolute;
            width: 100%;
            height: 100%;
          }
        </style>
        <div id="background" class="foo">
          <p id="target" style="#000">Content</p>
        </div>
      `);

      assert.isTrue(contrastEvaluate.apply(checkContext, params));
    });

    it('should not return undefined if pseudo element has visibility: hidden', () => {
      const params = checkSetup(html`
        <style>
          .foo {
            position: relative;
          }
          .foo:before {
            content: '';
            position: absolute;
            width: 100%;
            height: 100%;
            background-color: red;
            visibility: hidden;
          }
        </style>
        <div id="background" class="foo">
          <p id="target" style="#000">Content</p>
        </div>
      `);

      assert.isTrue(contrastEvaluate.apply(checkContext, params));
    });

    it('should not return undefined if pseudo element has display: none', () => {
      const params = checkSetup(html`
        <style>
          .foo {
            position: relative;
          }
          .foo:before {
            content: '';
            position: absolute;
            width: 100%;
            height: 100%;
            background-color: red;
            display: none;
          }
        </style>
        <div id="background" class="foo">
          <p id="target" style="#000">Content</p>
        </div>
      `);

      assert.isTrue(contrastEvaluate.apply(checkContext, params));
    });

    it('should return undefined if pseudo element is more than 25% of the element', () => {
      const params = checkSetup(html`
        <style>
          .foo {
            position: relative;
            width: 100px;
            height: 100px;
          }
          .foo:before {
            content: '';
            position: absolute;
            width: 26px;
            height: 100px;
            background: red;
          }
        </style>
        <p id="target" class="foo">Content</p>
      `);
      assert.isUndefined(contrastEvaluate.apply(checkContext, params));
    });

    it('should not return undefined if pseudo element is 25% of the element', () => {
      const params = checkSetup(html`
        <style>
          .foo {
            position: relative;
            width: 100px;
            height: 100px;
          }
          .foo:before {
            content: '';
            position: absolute;
            width: 25px;
            height: 100px;
            background: red;
          }
        </style>
        <p id="target" class="foo">Content</p>
      `);
      assert.isTrue(contrastEvaluate.apply(checkContext, params));
    });
  });

  describe('with special texts', () => {
    it('should return undefined for a single character text with insufficient contrast', () => {
      const params = checkSetup(html`
        <div style="background-color: #FFF;">
          <div style="color:#DDD;" id="target">X</div>
        </div>
      `);

      const actual = contrastEvaluate.apply(checkContext, params);
      assert.isUndefined(actual);
      assert.equal(checkContext._data.messageKey, 'shortTextContent');
    });

    it('should return true for a single character text with insufficient contrast', () => {
      const params = checkSetup(html`
        <div style="background-color: #FFF;">
          <div style="color:#DDD;" id="target">X</div>
        </div>
      `);

      const actual = contrastEvaluate.apply(checkContext, params);
      assert.isUndefined(actual);
      assert.equal(checkContext._data.messageKey, 'shortTextContent');
    });

    it('should report why the background is unknown for a single character text', () => {
      const params = checkSetup(html`
        <div
          style="background: linear-gradient(#fff, #000); height: 40px; width: 40px;"
        >
          <div style="color:#DDD;" id="target">X</div>
        </div>
      `);

      const actual = contrastEvaluate.apply(checkContext, params);
      assert.isUndefined(actual);
      assert.equal(checkContext._data.messageKey, 'bgGradient');
    });

    it('should return undefined when the text only contains nonBmp unicode when the ignoreUnicode option is true', () => {
      const params = checkSetup(
        html`
          <div style="background-color: #FFF;">
            <div style="color:#DDD;" id="target">
              &#x20A0; &#x20A1; &#x20A2; &#x20A3;
            </div>
          </div>
        `,
        {
          ignoreUnicode: true
        }
      );

      const actual = contrastEvaluate.apply(checkContext, params);
      assert.isUndefined(actual);
      assert.equal(checkContext._data.messageKey, 'nonBmp');
    });

    it('should return true when the text only contains nonBmp unicode when the ignoreUnicode option is false, and there is sufficient contrast', () => {
      const params = checkSetup(
        html`
          <div style="background-color: #FFF;">
            <div style="color:#000;" id="target">◓</div>
          </div>
        `,
        {
          ignoreUnicode: false
        }
      );

      const actual = contrastEvaluate.apply(checkContext, params);
      assert.isTrue(actual);
    });

    it('should return undefined when the text only contains nonBmp unicode when the ignoreUnicode option is false and the ignoreLength option is default, and there is insufficient contrast', () => {
      const params = checkSetup(
        html`
          <div style="background-color: #FFF;">
            <div style="color:#DDD;" id="target">◓</div>
          </div>
        `,
        {
          ignoreUnicode: false
        }
      );

      const actual = contrastEvaluate.apply(checkContext, params);
      assert.isUndefined(actual);
      assert.equal(checkContext._data.messageKey, 'shortTextContent');
    });

    it('should return false when the text only contains nonBmp unicode when the ignoreUnicode option is false and the ignoreLength option is true, and there is insufficient contrast', () => {
      const params = checkSetup(
        html`
          <div style="background-color: #FFF;">
            <div style="color:#DDD;" id="target">◓</div>
          </div>
        `,
        {
          ignoreUnicode: false,
          ignoreLength: true
        }
      );

      const actual = contrastEvaluate.apply(checkContext, params);
      assert.isFalse(actual);
    });

    it('should return undefined with bgOverlap for a single character text with insufficient contrast under an overlay', () => {
      const params = checkSetup(html`
        <div style="background-color: #FFF; position: relative;">
          <div style="color:#DDD;" id="target">X</div>
          <div
            style="position: absolute; top: 0; left: 0; width: 100%; height: 100%; pointer-events: none; background: rgba(0, 0, 0, 0.1);"
          ></div>
        </div>
      `);

      const actual = contrastEvaluate.apply(checkContext, params);
      assert.isUndefined(actual);
      assert.equal(checkContext._data.messageKey, 'bgOverlap');
    });
  });

  describe('with empty text entry', () => {
    it('should return undefined for an empty text input with insufficient contrast', () => {
      const params = checkSetup(html`
        <input
          id="target"
          type="text"
          style="background-color: #fff; color: #eee"
        />
      `);

      const actual = contrastEvaluate.apply(checkContext, params);
      assert.isUndefined(actual);
      assert.equal(checkContext._data.messageKey, 'emptyValue');
    });

    it('should return undefined for an empty textarea with insufficient contrast', () => {
      const params = checkSetup(
        '<textarea id="target" style="background-color: #fff; color: #eee"></textarea>'
      );

      const actual = contrastEvaluate.apply(checkContext, params);
      assert.isUndefined(actual);
      assert.equal(checkContext._data.messageKey, 'emptyValue');
    });

    it('should return undefined for an empty password input with insufficient contrast', () => {
      const params = checkSetup(html`
        <input
          id="target"
          type="password"
          style="background-color: #fff; color: #eee"
        />
      `);

      const actual = contrastEvaluate.apply(checkContext, params);
      assert.isUndefined(actual);
      assert.equal(checkContext._data.messageKey, 'emptyValue');
    });

    it('should return undefined for an empty text input with a placeholder and insufficient contrast', () => {
      const params = checkSetup(html`
        <style>
          .placeholder-000::placeholder {
            color: #000;
          }
        </style>
        <input
          id="target"
          type="text"
          class="placeholder-000"
          placeholder="Placeholder"
          style="background-color: #fff; color: #eee"
        />
      `);

      const actual = contrastEvaluate.apply(checkContext, params);
      assert.isUndefined(actual);
      assert.equal(checkContext._data.messageKey, 'emptyValue');
    });

    it('should return undefined for a whitespace-only text input with insufficient contrast', () => {
      const params = checkSetup(html`
        <input
          id="target"
          type="text"
          value="   "
          style="background-color: #fff; color: #eee"
        />
      `);

      const actual = contrastEvaluate.apply(checkContext, params);
      assert.isUndefined(actual);
      assert.equal(checkContext._data.messageKey, 'emptyValue');
    });

    it('should return true for an empty text input with sufficient contrast', () => {
      const params = checkSetup(html`
        <input
          id="target"
          type="text"
          style="background-color: #fff; color: #000"
        />
      `);

      assert.isTrue(contrastEvaluate.apply(checkContext, params));
    });

    it('should return false for a text input with a value and insufficient contrast', () => {
      const params = checkSetup(html`
        <input
          id="target"
          type="text"
          value="hello"
          style="background-color: #fff; color: #eee"
        />
      `);

      const actual = contrastEvaluate.apply(checkContext, params);
      assert.isFalse(actual);
    });

    it('should return false for a text input with a script-set value and insufficient contrast', () => {
      const input = document.createElement('input');
      input.id = 'target';
      input.type = 'text';
      input.setAttribute('style', 'background-color: #fff; color: #eee');
      input.value = 'hello';
      const params = checkSetup(input);

      const actual = contrastEvaluate.apply(checkContext, params);
      assert.isFalse(actual);
    });

    it('should return undefined with bgOverlap for an empty text input with insufficient contrast under an overlay', () => {
      const params = checkSetup(html`
        <div style="position: relative;">
          <input
            id="target"
            type="text"
            style="background-color: #fff; color: #eee"
          />
          <div
            style="position: absolute; top: 0; left: 0; width: 100%; height: 100%; pointer-events: none; background: rgba(0, 0, 0, 0.1);"
          ></div>
        </div>
      `);

      const actual = contrastEvaluate.apply(checkContext, params);
      assert.isUndefined(actual);
      assert.equal(checkContext._data.messageKey, 'bgOverlap');
    });

    it('should return undefined for an empty text input in Shadow DOM with insufficient contrast', () => {
      const params = checkSetup(html`
        <div>
          <template shadowrootmode="open">
            <input
              id="target"
              type="text"
              style="background-color: #fff; color: #eee"
            />
          </template>
        </div>
      `);

      const actual = contrastEvaluate.apply(checkContext, params);
      assert.isUndefined(actual);
      assert.equal(checkContext._data.messageKey, 'emptyValue');
    });
  });

  describe('options', () => {
    it('should support options.boldValue', () => {
      const params = checkSetup(
        html`
          <div
            style="color: gray; background-color: white; font-size: 14pt; font-weight: 100"
            id="target"
          >
            <span style="font-weight:bolder">My text</span>
          </div>
        `,
        {
          boldValue: 100
        }
      );

      assert.isTrue(contrastEvaluate.apply(checkContext, params));
      assert.deepEqual(checkContext._relatedNodes, []);
    });

    it('should support options.boldTextPt', () => {
      const params = checkSetup(
        html`
          <div
            style="color: gray; background-color: white; font-size: 6pt; font-weight: 700"
            id="target"
          >
            <span style="font-weight:bolder">My text</span>
          </div>
        `,
        {
          boldTextPt: 6
        }
      );

      assert.isTrue(contrastEvaluate.apply(checkContext, params));
      assert.deepEqual(checkContext._relatedNodes, []);
    });

    it('should support options.largeTextPt', () => {
      const params = checkSetup(
        html`
          <div
            style="color: gray; background-color: white; font-size: 6pt; font-weight: 100"
            id="target"
          >
            <span style="font-weight:bolder">My text</span>
          </div>
        `,
        {
          largeTextPt: 6
        }
      );

      assert.isTrue(contrastEvaluate.apply(checkContext, params));
      assert.deepEqual(checkContext._relatedNodes, []);
    });

    it('should support options.contrastRatio.normal.expected', () => {
      const params = checkSetup(
        html`
          <div
            style="color: #999; background-color: white; font-size: 14pt; font-weight: 100"
            id="target"
          >
            <span style="font-weight:bolder">My text</span>
          </div>
        `,
        {
          contrastRatio: {
            normal: {
              expected: 2.5
            }
          }
        }
      );

      assert.isTrue(contrastEvaluate.apply(checkContext, params));
      assert.deepEqual(checkContext._relatedNodes, []);
    });

    it('should support options.contrastRatio.normal.minThreshold', () => {
      const params = checkSetup(
        html`
          <div
            style="color: #999; background-color: white; font-size: 14pt; font-weight: 100"
            id="target"
          >
            <span style="font-weight:bolder">My text</span>
          </div>
        `,
        {
          contrastRatio: {
            normal: {
              minThreshold: 3
            }
          }
        }
      );

      assert.isTrue(contrastEvaluate.apply(checkContext, params));
      assert.deepEqual(checkContext._relatedNodes, []);
    });

    it('should not report incomplete when  options.contrastRatio.normal.minThreshold is set', () => {
      const params = checkSetup(
        html` <p
          id="target"
          style="color: #666; background: linear-gradient(to right, #FFF, #0FF); width: 300px"
        >
          Some text in English
        </p>`,
        {
          contrastRatio: {
            normal: {
              minThreshold: 3
            }
          }
        }
      );

      assert.isTrue(contrastEvaluate.apply(checkContext, params));
      assert.isUndefined(checkContext._data.messageKey);
    });

    it('should support options.contrastRatio.normal.maxThreshold', () => {
      const params = checkSetup(
        html`
          <div
            style="color: #999; background-color: white; font-size: 14pt; font-weight: 100"
            id="target"
          >
            <span style="font-weight:bolder">My text</span>
          </div>
        `,
        {
          contrastRatio: {
            normal: {
              maxThreshold: 2
            }
          }
        }
      );

      assert.isTrue(contrastEvaluate.apply(checkContext, params));
      assert.deepEqual(checkContext._relatedNodes, []);
    });

    it('should not report incomplete when  options.contrastRatio.normal.maxThreshold is set', () => {
      const params = checkSetup(
        html` <p
          id="target"
          style="color: #666; background: linear-gradient(to right, #FFF, #0FF); width: 300px"
        >
          Some text in English
        </p>`,
        {
          contrastRatio: {
            normal: {
              maxThreshold: 2
            }
          }
        }
      );

      assert.isTrue(contrastEvaluate.apply(checkContext, params));
      assert.isUndefined(checkContext._data.messageKey);
    });

    it('should support options.contrastRatio.large.expected', () => {
      const params = checkSetup(
        html`
          <div
            style="color: #ccc; background-color: white; font-size: 18pt; font-weight: 100"
            id="target"
          >
            <span style="font-weight:bolder">My text</span>
          </div>
        `,
        {
          contrastRatio: {
            large: {
              expected: 1.5
            }
          }
        }
      );

      assert.isTrue(contrastEvaluate.apply(checkContext, params));
      assert.deepEqual(checkContext._relatedNodes, []);
    });

    it('should support options.contrastRatio.large.minThreshold', () => {
      const params = checkSetup(
        html`
          <div
            style="color: #ccc; background-color: white; font-size: 18pt; font-weight: 100"
            id="target"
          >
            <span style="font-weight:bolder">My text</span>
          </div>
        `,
        {
          contrastRatio: {
            large: {
              minThreshold: 2
            }
          }
        }
      );

      assert.isTrue(contrastEvaluate.apply(checkContext, params));
      assert.deepEqual(checkContext._relatedNodes, []);
    });

    it('should not report incomplete when  options.contrastRatio.large.minThreshold is set', () => {
      const params = checkSetup(
        html` <p
          id="target"
          style="color: #666; background: linear-gradient(to right, #FFF, #0FF); width: 300px; font-size: 18pt;"
        >
          Some text in English
        </p>`,
        {
          contrastRatio: {
            large: {
              minThreshold: 2
            }
          }
        }
      );

      assert.isTrue(contrastEvaluate.apply(checkContext, params));
      assert.isUndefined(checkContext._data.messageKey);
    });

    it('should support options.contrastRatio.large.maxThreshold', () => {
      const params = checkSetup(
        html`
          <div
            style="color: #ccc; background-color: white; font-size: 18pt; font-weight: 100"
            id="target"
          >
            <span style="font-weight:bolder">My text</span>
          </div>
        `,
        {
          contrastRatio: {
            large: {
              maxThreshold: 1.2
            }
          }
        }
      );

      assert.isTrue(contrastEvaluate.apply(checkContext, params));
      assert.deepEqual(checkContext._relatedNodes, []);
    });

    it('should not report incomplete when  options.contrastRatio.large.maxThreshold is set', () => {
      const params = checkSetup(
        html` <p
          id="target"
          style="color: #666; background: linear-gradient(to right, #FFF, #0FF); width: 300px; font-size: 18pt;"
        >
          Some text in English
        </p>`,
        {
          contrastRatio: {
            large: {
              maxThreshold: 2
            }
          }
        }
      );

      assert.isTrue(contrastEvaluate.apply(checkContext, params));
      assert.isUndefined(checkContext._data.messageKey);
    });

    it('should ignore pseudo element with options.ignorePseudo', () => {
      const params = checkSetup(
        html`
          <style>
            .foo {
              position: relative;
            }
            .foo:after {
              content: '';
              position: absolute;
              width: 100%;
              height: 100%;
              background: red;
            }
          </style>
          <div id="background" class="foo">
            <p id="target" style="#000">Content</p>
          </div>
        `,
        {
          ignorePseudo: true
        }
      );

      assert.isTrue(contrastEvaluate.apply(checkContext, params));
    });

    it('should adjust the pseudo element minimum size with the options.pseudoSizeThreshold', () => {
      const params = checkSetup(
        html`
          <style>
            .foo {
              position: relative;
              width: 100px;
              height: 100px;
            }
            .foo:before {
              content: '';
              position: absolute;
              width: 22%;
              height: 100%;
              background: red;
            }
          </style>
          <p id="target" class="foo">Content</p>
        `,
        {
          pseudoSizeThreshold: 0.2
        }
      );
      assert.isUndefined(contrastEvaluate.apply(checkContext, params));
    });
  });

  it('returns colors across Shadow DOM boundaries', () => {
    const params = shadowCheckSetup(
      '<div id="container" style="background-color:black;"></div>',
      '<p style="color: #333;" id="target">Text</p>'
    );
    const container = fixture.querySelector('#container');
    const result = contrastEvaluate.apply(checkContext, params);
    assert.isFalse(result);
    assert.deepEqual(checkContext._relatedNodes, [container]);
  });

  it('handles <slot> elements', () => {
    fixture.innerHTML =
      '<div id="container" style="height: 100px;"><p id="target" style="color: #333;">Slotted text</p></div>';
    const container = fixture.querySelector('#container');
    const shadow = container.attachShadow({ mode: 'open' });

    shadow.innerHTML =
      '<div id="shadowContainer" style="position: absolute; background: black;"><slot></slot></div>';
    const shadowContainer = shadow.querySelector('#shadowContainer');
    axe.testUtils.flatTreeSetup(fixture);

    const target = fixture.querySelector('#target');
    const vNode = axe.utils.getNodeFromTree(target);
    const result = contrastEvaluate.call(
      checkContext,
      vNode.actualNode,
      null,
      vNode
    );
    assert.isFalse(result);
    assert.deepEqual(checkContext._relatedNodes, [shadowContainer]);
  });

  describe('with text-shadow', () => {
    it('passes if thin text shadows have sufficient contrast with the text', () => {
      const params = checkSetup(html`
        <div
          id="target"
          style="background-color: #666; color:#aaa; 
        text-shadow: 0 0 0.09em #000, 0 0 0.09em #000, 0 0 0.09em #000;"
        >
          Hello world
        </div>
      `);
      assert.isTrue(contrastEvaluate.apply(checkContext, params));
    });

    it('does not count text shadows of offset 0, blur 0 as part of the background color', () => {
      const params = checkSetup(html`
        <div
          id="target"
          style="background-color: #fff; color:#0f833e; 
        text-shadow: 0 0 0 #000"
        >
          Hello world
        </div>
      `);

      const white = new axe.commons.color.Color(255, 255, 255, 1);

      assert.isTrue(contrastEvaluate.apply(checkContext, params));
      assert.equal(checkContext._data.bgColor, white.toHexString());
      assert.equal(checkContext._data.fgColor, '#0f833e');
      assert.equal(checkContext._data.contrastRatio, '4.84');
    });

    it('passes if thin text shadows have sufficient contrast with the background', () => {
      const params = checkSetup(html`
        <div
          id="target"
          style="background-color: #aaa; color:#666; 
        text-shadow: 0 0 0.09em #000, 0 0 0.09em #000, 0 0 0.09em #000;"
        >
          Hello world
        </div>
      `);
      assert.isTrue(contrastEvaluate.apply(checkContext, params));
    });

    it('fails if text shadows have sufficient contrast with the background if its width is thicker than `shadowOutlineEmMax`', () => {
      const checkOptions = { shadowOutlineEmMax: 0.05 };
      const params = checkSetup(
        html`
          <div
            id="target"
            style="background-color: #aaa; color:#666; 
        text-shadow: 0 0 0.09em #000, 0 0 0.09em #000, 0 0 0.09em #000;"
          >
            Hello world
          </div>
        `,
        checkOptions
      );
      assert.isFalse(contrastEvaluate.apply(checkContext, params));
      assert.equal(checkContext._data.messageKey, null);
    });

    it('fails if text shadows do not have sufficient contrast with the foreground', () => {
      const params = checkSetup(html`
        <div
          id="target"
          style="background-color: #aaa; color:#666; 
        text-shadow: 1px 1px 0.01em #000"
        >
          Hello world
        </div>
      `);
      assert.isFalse(contrastEvaluate.apply(checkContext, params));
      assert.isNull(checkContext._data.messageKey);
    });

    it('fails if text shadows do not have sufficient contrast with the background', () => {
      const params = checkSetup(html`
        <div
          id="target"
          style="background-color: #aaa; color:#666; 
        text-shadow: 0 0 0.01em #000"
        >
          Hello world
        </div>
      `);
      assert.isFalse(contrastEvaluate.apply(checkContext, params));
      assert.equal(checkContext._data.messageKey, 'shadowOnBgColor');
    });

    it("fails if thick text shadows don't have sufficient contrast", () => {
      const params = checkSetup(html`
        <div
          id="target"
          style="background-color: #aaa; color:#666; 
        text-shadow: 0 0 0.09em #000, 0 0 0.09em #000, 0 0 0.09em #000;"
        >
          Hello world
        </div>
      `);
      assert.isTrue(contrastEvaluate.apply(checkContext, params));
    });

    it("passes if thin text shadows don't have sufficient contrast, but the text and background do", () => {
      const params = checkSetup(html`
        <div
          id="target"
          style="background-color: #aaa; color:#666; 
        text-shadow: 0 0 0.09em #000, 0 0 0.09em #000, 0 0 0.09em #000;"
        >
          Hello world
        </div>
      `);
      assert.isTrue(contrastEvaluate.apply(checkContext, params));
    });

    it('incompletes if text-shadow is only on part of the text', () => {
      const params = checkSetup(html`
        <div
          id="target"
          style="
    background-color: #aaa;
    color:#666; 
    text-shadow: 1px 1px #000;
  "
        >
          Hello world
        </div>
      `);

      assert.isUndefined(contrastEvaluate.apply(checkContext, params));
      assert.deepEqual(checkContext._relatedNodes, []);
      assert.deepEqual(checkContext._data, {
        messageKey: 'complexTextShadows'
      });
    });
  });

  describe('svg text', () => {
    it('fails text whose fill does not contrast with the page', () => {
      const params = checkSetup(html`
        <svg width="200" height="50">
          <text id="target" x="10" y="30" fill="#949494" font-size="14">
            Hello
          </text>
        </svg>
      `);

      assert.isFalse(contrastEvaluate.apply(checkContext, params));
      assert.equal(checkContext._data.fgColor, '#949494');
      assert.equal(checkContext._data.bgColor, '#ffffff');
    });

    it('passes text whose fill contrasts with the page', () => {
      const params = checkSetup(html`
        <svg width="200" height="50">
          <text id="target" x="10" y="30" fill="#000000" font-size="14">
            Hello
          </text>
        </svg>
      `);

      assert.isTrue(contrastEvaluate.apply(checkContext, params));
      assert.equal(checkContext._data.fgColor, '#000000');
    });

    it('reads the background through the svg element', () => {
      const params = checkSetup(html`
        <div style="background-color: #000000;">
          <svg width="200" height="50">
            <text id="target" x="10" y="30" fill="#ffffff" font-size="14">
              Hello
            </text>
          </svg>
        </div>
      `);

      assert.isTrue(contrastEvaluate.apply(checkContext, params));
      assert.equal(checkContext._data.bgColor, '#000000');
    });

    it('uses the size of the text on the screen', () => {
      const params = checkSetup(html`
        <svg viewBox="0 0 100 50" width="300" height="150">
          <g transform="scale(2) rotate(10)">
            <text id="target" x="5" y="10" fill="#888" font-size="5">
              Hello
            </text>
          </g>
        </svg>
      `);

      assert.isTrue(contrastEvaluate.apply(checkContext, params));
      assert.equal(checkContext._data.fontSize, '22.5pt (30px)');
      assert.equal(checkContext._data.expectedContrastRatio, '3:1');
    });

    it('ignores a CSS transform outside the svg, as for other text', () => {
      const params = checkSetup(html`
        <div style="transform: scale(0.5)">
          <svg
            viewBox="0 0 100 50"
            width="200"
            height="100"
            style="transform: scale(0.5)"
          >
            <text id="target" x="5" y="20" fill="#888" font-size="15">
              Hello
            </text>
          </svg>
        </div>
      `);

      assert.isTrue(contrastEvaluate.apply(checkContext, params));
      assert.equal(checkContext._data.fontSize, '22.5pt (30px)');
    });

    it('uses the size of text in a nested svg', () => {
      const params = checkSetup(html`
        <div style="transform: scale(0.5)">
          <svg viewBox="0 0 100 50" width="200" height="100">
            <g transform="scale(3)">
              <svg viewBox="0 0 50 25" width="100" height="50">
                <text
                  id="target"
                  x="1"
                  y="5"
                  fill="#888"
                  font-size="5"
                  transform="scale(0.5)"
                >
                  Hello
                </text>
              </svg>
            </g>
          </svg>
        </div>
      `);

      assert.isTrue(contrastEvaluate.apply(checkContext, params));
      assert.equal(checkContext._data.fontSize, '22.5pt (30px)');
    });

    it('is incomplete when a painted shape sits behind the text', () => {
      const params = checkSetup(html`
        <svg width="200" height="50">
          <rect x="0" y="0" width="200" height="50" fill="#000000"></rect>
          <text id="target" x="10" y="30" fill="#ffffff" font-size="14">
            Hello
          </text>
        </svg>
      `);

      assert.isUndefined(contrastEvaluate.apply(checkContext, params));
      assert.equal(checkContext._data.messageKey, 'imgNode');
    });
  });

  describe('with content-visibility: auto', () => {
    async function setup(section) {
      const params = checkSetup(html`
        <div style="height: 6000px"></div>
        ${section}
        <p id="after" style="color: #222">After</p>
      `);
      await new Promise(resolve =>
        requestAnimationFrame(() => requestAnimationFrame(resolve))
      );
      return params;
    }

    it('should use the background of a section that is not rendered and has the wrong size', async () => {
      const params = await setup(html`
        <section
          style="content-visibility: auto; contain-intrinsic-size: 10px 20px; background: #000"
        >
          <p>One</p>
          <p id="target" style="color: #eee">Two</p>
        </section>
      `);
      assert.isTrue(contrastEvaluate.apply(checkContext, params));
      assert.equal(checkContext._data.bgColor, '#000000');
    });

    it('should return false for real failures in such a section', async () => {
      const params = await setup(html`
        <section
          style="content-visibility: auto; contain-intrinsic-size: 10px 20px; background: #000"
        >
          <p>One</p>
          <p id="target" style="color: #333">Two</p>
        </section>
      `);
      assert.isFalse(contrastEvaluate.apply(checkContext, params));
      assert.equal(checkContext._data.bgColor, '#000000');
    });

    it('should return undefined when the section has no height', async () => {
      const params = await setup(html`
        <section style="content-visibility: auto; background: #000">
          <p>One</p>
          <p id="target" style="color: #eee">Two</p>
        </section>
      `);
      assert.isUndefined(contrastEvaluate.apply(checkContext, params));
      assert.equal(checkContext._data.messageKey, 'outsideViewport');
    });

    it('should use the background behind a section that has no height and no background', async () => {
      const params = await setup(html`
        <div style="background: #000; padding: 10px; height: 200px">
          <section style="content-visibility: auto">
            <p>One</p>
            <p id="target" style="color: #eee">Two</p>
          </section>
        </div>
      `);
      assert.isTrue(contrastEvaluate.apply(checkContext, params));
      assert.equal(checkContext._data.bgColor, '#000000');
    });

    it('should use the background of an ancestor that has no height until the section is rendered', async () => {
      const params = await setup(html`
        <div style="background: #000">
          <section style="content-visibility: auto">
            <p id="target" style="color: #eee">Text</p>
          </section>
        </div>
      `);
      assert.isTrue(contrastEvaluate.apply(checkContext, params));
      assert.equal(checkContext._data.bgColor, '#000000');
    });

    it('should not use the background of an ancestor that stays empty around a floated section', async () => {
      const params = await setup(html`
        <div style="background: #fff; height: 100px">
          <div style="background: #000">
            <section
              style="content-visibility: auto; float: left; width: 300px"
            >
              <p id="target" style="color: #333">Text</p>
            </section>
          </div>
        </div>
      `);
      assert.isTrue(contrastEvaluate.apply(checkContext, params));
      assert.equal(checkContext._data.bgColor, '#ffffff');
    });

    it('should use the background of an ancestor around the floated sections it contains', async () => {
      const float = html`<section
        style="content-visibility: auto; float: left; width: 300px"
      >
        <p id="target" style="color: #eee">Text</p>
      </section>`;
      const bands = {
        'flow-root': html`<div style="background: #000; display: flow-root">
          ${float}
        </div>`,
        flex: html`<div style="background: #000; display: flex">${float}</div>`,
        'clear: both': html`<div style="background: #000">
          <div>${float}</div>
          <div style="clear: both"></div>
        </div>`,
        '::after': html`<style>
            #band::after {
              content: '';
              display: table;
              clear: both;
            }
          </style>
          <div id="band" style="background: #000">${float}</div>`
      };
      for (const [name, band] of Object.entries(bands)) {
        const params = await setup(band);
        assert.isTrue(contrastEvaluate.apply(checkContext, params), name);
        assert.equal(checkContext._data.bgColor, '#000000', name);
      }
    });

    const layerStyle = 'position: absolute; inset: 0; background: #fff';
    const sectionStyle = 'content-visibility: auto; position: relative';
    const text = html`<div style="position: relative">
      <p>One</p>
      <p id="target" style="color: #eee">Two</p>
    </div>`;

    it('should use the background of a layer that covers a section that is not rendered', async () => {
      const layer = `<div style="${layerStyle}"></div>`;
      const sections = {
        'in the section': html`<div style="background: #000">
          <section style="${sectionStyle}">${layer}${text}</section>
        </div>`,
        'next to the section': html`<div
          style="background: #000; position: relative"
        >
          ${layer}
          <section style="${sectionStyle}">${text}</section>
        </div>`,
        'in a layer': html`<div style="background: #000">
          <section style="${sectionStyle}">
            <div style="position: absolute; inset: 0">${layer}</div>
            ${text}
          </section>
        </div>`,
        'in a section with the wrong size': html`<div
          style="background: #000; padding: 20px"
        >
          <section style="${sectionStyle}; contain-intrinsic-size: 10px 20px">
            ${layer}${text}
          </section>
        </div>`
      };
      for (const [name, section] of Object.entries(sections)) {
        const params = await setup(section);
        assert.isFalse(contrastEvaluate.apply(checkContext, params), name);
        assert.equal(checkContext._data.bgColor, '#ffffff', name);
      }
    });

    it('should return undefined when a layer of such a section may cover the text', async () => {
      const layers = {
        elmPartiallyObscured: `<div style="${layerStyle}; height: 0; overflow: hidden">
          <p>Closed</p>
        </div>`,
        imgNode: `<div style="position: absolute; inset: 0">
          <img src="${tinyGifDataUri}" style="width: 100%; height: 100%">
        </div>`,
        outsideViewport: `<style>
          #section::before { content: ''; ${layerStyle} }
        </style>`
      };
      for (const [messageKey, layer] of Object.entries(layers)) {
        const params = await setup(html`
          <div style="background: #000">
            <section id="section" style="${sectionStyle}">
              ${layer}${text}
            </section>
          </div>
        `);
        assert.isUndefined(contrastEvaluate.apply(checkContext, params));
        assert.equal(checkContext._data.messageKey, messageKey);
      }
    });

    it('should use the background of such a section when only nested content sticks out', async () => {
      const contents = {
        floated: html`<div>
          <div style="float: left">
            <p>One</p>
            <p id="target">Two</p>
          </div>
        </div>`,
        absolute: html`<div style="position: relative; height: 20px">
          <p id="target" style="position: absolute; top: 100px">Two</p>
        </div>`,
        'display: contents': html`<div style="display: contents">
          <p>One</p>
          <p id="target">Two</p>
        </div>`
      };
      for (const [name, content] of Object.entries(contents)) {
        const params = await setup(html`
          <section
            style="content-visibility: auto; contain-intrinsic-size: 10px 20px; background: #000; color: #eee"
          >
            ${content}
          </section>
        `);
        assert.isTrue(contrastEvaluate.apply(checkContext, params), name);
        assert.equal(checkContext._data.bgColor, '#000000', name);
      }
    });

    it('should not use the overflow of such a section as the background of later text', async () => {
      const [, options] = await setup(html`
        <section
          style="content-visibility: auto; contain-intrinsic-size: 10px 20px"
        >
          <div style="background: #000; color: #fff">
            <p>One</p>
            <p id="target">Two</p>
            <p>Three</p>
          </div>
        </section>
      `);
      const after = document.querySelector('#after');
      const actual = contrastEvaluate.call(
        checkContext,
        after,
        options,
        axe.utils.getNodeFromTree(after)
      );
      assert.isTrue(actual);
      assert.equal(checkContext._data.bgColor, '#ffffff');
    });
  });

  describe('with texts of the same color', () => {
    const enhancedEvaluate = axe.testUtils.getCheckEvaluate(
      'color-contrast-enhanced'
    );

    function evaluate(id, checkEvaluate = contrastEvaluate) {
      checkContext.reset();
      const node = document.getElementById(id);
      const vNode = axe.utils.getNodeFromTree(node);
      const result = checkEvaluate.call(checkContext, node, undefined, vNode);
      return { result, ...checkContext._data };
    }

    it('gives both checks the same colors and their own result', () => {
      fixtureSetup(html`
        <div style="background: #fff; color: #767676">
          <p id="first">One</p>
          <p id="second">Two</p>
        </div>
      `);
      ['first', 'second'].forEach(id => {
        const enhanced = evaluate(id, enhancedEvaluate);
        const minimum = evaluate(id);
        assert.isFalse(enhanced.result);
        assert.isTrue(minimum.result);
        [enhanced, minimum].forEach(({ fgColor, bgColor, contrastRatio }) => {
          assert.deepEqual(
            { fgColor, bgColor, contrastRatio },
            { fgColor: '#767676', bgColor: '#ffffff', contrastRatio: 4.54 }
          );
        });
      });
    });

    it('keeps texts on different backgrounds apart', () => {
      fixtureSetup(html`
        <div style="color: #767676; background: #fff">
          <p id="light">One</p>
          <div style="background: #000"><p id="dark">Two</p></div>
        </div>
      `);
      assert.equal(evaluate('light').bgColor, '#ffffff');
      assert.equal(evaluate('dark').bgColor, '#000000');
      assert.equal(evaluate('light', enhancedEvaluate).bgColor, '#ffffff');
    });

    it('uses the stroke of only one of the texts', () => {
      fixtureSetup(html`
        <div style="background: #fff; color: #767676; font-size: 20px">
          <p id="plain">One</p>
          <p id="stroke" style="-webkit-text-stroke: 4px #000">Two</p>
        </div>
      `);
      assert.equal(evaluate('plain').fgColor, '#767676');
      assert.equal(evaluate('stroke').fgColor, '#000000');
      assert.equal(evaluate('plain').fgColor, '#767676');
    });

    it('blends a transparent text with its background', () => {
      fixtureSetup(html`
        <div style="background: #fff">
          <p id="target" style="color: rgba(0, 0, 0, 0.5)">One</p>
        </div>
      `);
      assert.equal(evaluate('target').fgColor, '#808080');
      assert.equal(evaluate('target').contrastRatio, 3.94);
    });
  });

  describe('opacity message', () => {
    const contrastEnhancedEvaluate = axe.testUtils.getCheckEvaluate(
      'color-contrast-enhanced'
    );

    function failMessage(checkId = 'color-contrast') {
      return axe.utils.getCheckMessage(checkId, 'fail', checkContext._data);
    }

    it('keeps the default fail message when no opacity is applied', () => {
      const params = checkSetup(html`
        <div style="background-color: #fff">
          <span id="target" style="color: #949494">Hello World</span>
        </div>
      `);

      assert.isFalse(contrastEvaluate.apply(checkContext, params));
      assert.equal(checkContext._data.fgColor, '#949494');
      assert.isNull(checkContext._data.messageKey);
      assert.isUndefined(checkContext._data.opacitySource);
      assert.notInclude(failMessage(), 'opacity');
    });

    it('notes parent opacity and keeps the blended foreground color', () => {
      const params = checkSetup(html`
        <div style="opacity: 0.85; background-color: #fff">
          <span id="target" style="color: #0065b9">Hello World</span>
        </div>
      `);

      assert.isFalse(contrastEvaluate.apply(checkContext, params));
      assert.match(checkContext._data.fgColor, /^#267cc[34]$/);
      assert.equal(checkContext._data.bgColor, '#ffffff');
      assert.equal(checkContext._data.messageKey, 'opacity');
      assert.equal(checkContext._data.opacitySource, 'a parent element');
      assert.include(
        failMessage(),
        'Colors include opacity from a parent element'
      );
    });

    it('notes opacity from a higher ancestor', () => {
      const params = checkSetup(html`
        <div style="opacity: 0.85; background-color: #fff">
          <div>
            <span id="target" style="color: #0065b9">Hello World</span>
          </div>
        </div>
      `);

      assert.isFalse(contrastEvaluate.apply(checkContext, params));
      assert.equal(checkContext._data.messageKey, 'opacity');
      assert.equal(checkContext._data.opacitySource, 'a parent element');
      assert.include(
        failMessage(),
        'Colors include opacity from a parent element'
      );
    });

    it('relates the nearest parent with opacity', () => {
      const params = checkSetup(html`
        <div style="opacity: 0.95; background-color: #fff">
          <div id="opacity" style="opacity: 0.85">
            <div>
              <span id="target" style="color: #0065b9">Hello World</span>
            </div>
          </div>
        </div>
      `);

      assert.isFalse(contrastEvaluate.apply(checkContext, params));
      assert.isTrue(
        checkContext._relatedNodes.includes(document.querySelector('#opacity'))
      );
    });

    it('notes combined opacity from nested ancestors', () => {
      const params = checkSetup(html`
        <div style="opacity: 0.9; background-color: #fff">
          <div style="opacity: 0.9">
            <span id="target" style="color: #0065b9">Hello World</span>
          </div>
        </div>
      `);

      assert.isFalse(contrastEvaluate.apply(checkContext, params));
      assert.notEqual(checkContext._data.fgColor, '#0065b9');
      assert.equal(checkContext._data.messageKey, 'opacity');
      assert.equal(checkContext._data.opacitySource, 'a parent element');
    });

    it('notes opacity applied to the element itself', () => {
      const params = checkSetup(html`
        <div style="background-color: #fff">
          <span id="target" style="color: #0065b9; opacity: 0.85"
            >Hello World</span
          >
        </div>
      `);

      assert.isFalse(contrastEvaluate.apply(checkContext, params));
      assert.notEqual(checkContext._data.fgColor, '#0065b9');
      assert.equal(checkContext._data.messageKey, 'opacity');
      assert.equal(checkContext._data.opacitySource, 'the element');
      assert.include(failMessage(), 'Colors include opacity from the element');
    });

    it('notes opacity from a filter', () => {
      const parentParams = checkSetup(html`
        <div id="filter" style="filter: opacity(0.85); background-color: #fff">
          <span id="target" style="color: #0065b9">Hello World</span>
        </div>
      `);
      assert.isFalse(contrastEvaluate.apply(checkContext, parentParams));
      assert.equal(checkContext._data.messageKey, 'opacity');
      assert.equal(checkContext._data.opacitySource, 'a parent element');
      assert.deepEqual(checkContext._relatedNodes, [
        document.querySelector('#filter')
      ]);

      const ownParams = checkSetup(html`
        <p id="target" style="color: #0065b9; filter: opacity(85%)">
          Hello World
        </p>
      `);
      assert.isFalse(contrastEvaluate.apply(checkContext, ownParams));
      assert.equal(checkContext._data.messageKey, 'opacity');
      assert.equal(checkContext._data.opacitySource, 'the element');
    });

    it('prefers the parent source when both the element and a parent have opacity', () => {
      const params = checkSetup(html`
        <div style="opacity: 0.9; background-color: #fff">
          <span id="target" style="color: #0065b9; opacity: 0.9"
            >Hello World</span
          >
        </div>
      `);

      assert.isFalse(contrastEvaluate.apply(checkContext, params));
      assert.equal(checkContext._data.messageKey, 'opacity');
      assert.equal(checkContext._data.opacitySource, 'a parent element');
    });

    it('does not change the pass result when parent opacity still leaves sufficient contrast', () => {
      const params = checkSetup(html`
        <div style="opacity: 0.95; background-color: #fff">
          <span id="target" style="color: #000">Hello World</span>
        </div>
      `);

      assert.isTrue(contrastEvaluate.apply(checkContext, params));
      assert.isUndefined(checkContext._data.opacitySource);
    });

    it('does not treat opacity: 1 as reduced opacity', () => {
      const params = checkSetup(html`
        <div style="opacity: 1; background-color: #fff">
          <span id="target" style="color: #949494">Hello World</span>
        </div>
      `);

      assert.isFalse(contrastEvaluate.apply(checkContext, params));
      assert.equal(checkContext._data.fgColor, '#949494');
      assert.isNull(checkContext._data.messageKey);
      assert.isUndefined(checkContext._data.opacitySource);
    });

    it('keeps the shadowOnBgColor fail message', () => {
      const params = checkSetup(html`
        <div style="opacity: 0.85">
          <div
            id="target"
            style="background-color: #aaa; color:#666;
          text-shadow: 0 0 0.01em #000"
          >
            Hello world
          </div>
        </div>
      `);

      assert.isFalse(contrastEvaluate.apply(checkContext, params));
      assert.equal(checkContext._data.messageKey, 'shadowOnBgColor');
      assert.equal(checkContext._data.opacitySource, 'a parent element');
    });

    it('keeps the fgOnShadowColor fail message', () => {
      const params = checkSetup(html`
        <div style="opacity: 0.85">
          <div
            id="target"
            style="background-color: #000; color: #000; text-shadow: 0 0 0.01em #333"
          >
            Hello world
          </div>
        </div>
      `);

      assert.isFalse(contrastEvaluate.apply(checkContext, params));
      assert.equal(checkContext._data.messageKey, 'fgOnShadowColor');
      assert.equal(checkContext._data.opacitySource, 'a parent element');
    });

    it('notes shadow host opacity for content inside the shadow tree', () => {
      const params = checkSetup(html`
        <div id="shadow" style="opacity: 0.85; background-color: #fff">
          <template shadowrootmode="open">
            <span id="target" style="color: #0065b9">Hello World</span>
          </template>
        </div>
      `);

      assert.isFalse(contrastEvaluate.apply(checkContext, params));
      assert.equal(checkContext._data.messageKey, 'opacity');
      assert.equal(checkContext._data.opacitySource, 'a parent element');
    });

    it('notes parent opacity for color-contrast-enhanced', () => {
      const params = checkSetup(html`
        <div style="opacity: 0.85; background-color: #fff">
          <span id="target" style="color: #595959">Hello World</span>
        </div>
      `);

      assert.isFalse(contrastEnhancedEvaluate.apply(checkContext, params));
      assert.notEqual(checkContext._data.fgColor, '#595959');
      assert.equal(checkContext._data.messageKey, 'opacity');
      assert.equal(checkContext._data.opacitySource, 'a parent element');
      assert.include(
        failMessage('color-contrast-enhanced'),
        'Colors include opacity from a parent element'
      );
    });

    it('keeps the default color-contrast-enhanced fail message when no opacity is applied', () => {
      const params = checkSetup(html`
        <div
          id="target"
          style="background-color: #666; color: white; font-size: 20px"
        >
          Hello World
        </div>
      `);

      assert.isFalse(contrastEnhancedEvaluate.apply(checkContext, params));
      assert.isNull(checkContext._data.messageKey);
      assert.isUndefined(checkContext._data.opacitySource);
      assert.notInclude(failMessage('color-contrast-enhanced'), 'opacity');
    });
  });
});
