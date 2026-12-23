describe('dom.isMultiline', () => {
  const html = axe.testUtils.html;
  const isMultiline = axe.commons.dom.isMultiline;
  const fixture = document.querySelector('#fixture');

  afterEach(() => {
    fixture.innerHTML = '';
  });

  it('returns false if there is a single line', () => {
    fixture.innerHTML = '<p>hello</p>';
    assert.isFalse(isMultiline(fixture.firstElementChild));
  });

  it('returns true if there are two lines', () => {
    fixture.innerHTML = '<p>hello <br> world</p>';
    assert.isTrue(isMultiline(fixture.firstElementChild));
  });

  it('handles single-line texts with varying font-sizes', () => {
    fixture.innerHTML = html`
      <p>
        <span style="font-size: 12px">small</span>
        <span style="font-size: 20px">large</span>
        <span style="font-size: 16px">medium</span>
      </p>
    `;
    assert.isFalse(isMultiline(fixture.firstElementChild));
  });

  it('returns true for overlapping lines with a small line-height', () => {
    fixture.innerHTML = html`<p
      data-target
      style="font-size: 20px; line-height: 20px; width: 200px"
    >
      The toy brought back fond memories of being lost in the rain forest.
    </p>`;
    assert.isTrue(isMultiline(fixture.querySelector('[data-target]')));
  });

  it('returns true for overlapping lines around an inline element', () => {
    fixture.innerHTML = html`<p
      data-target
      style="font: 20px/0.8 Arial; width: 200px"
    >
      The toy brought <b>back fond</b> memories of being lost in the rain
      forest.
    </p>`;
    assert.isTrue(isMultiline(fixture.querySelector('[data-target]')));
  });

  it('returns true for overlapping lines in a zoomed out and scaled down container', () => {
    fixture.innerHTML = html`<div style="zoom: 0.7; transform: scale(0.7)">
      <p data-target style="font: 20px/0.8 Arial">first<br />second</p>
    </div>`;
    assert.isTrue(isMultiline(fixture.querySelector('[data-target]')));
  });

  it('returns false for a single line with a small line-height', () => {
    fixture.innerHTML = html`<p data-target style="font: 20px/10px Arial">
      hello world
    </p>`;
    assert.isFalse(isMultiline(fixture.querySelector('[data-target]')));
  });

  it('returns false for a single line with superscript and subscript', () => {
    fixture.innerHTML = html`<p data-target style="line-height: 1">
      E = mc<sup>2</sup> and H<sub>2</sub>O
    </p>`;
    assert.isFalse(isMultiline(fixture.querySelector('[data-target]')));
  });

  it('returns false for a single line with moved and positioned elements', () => {
    fixture.innerHTML = html`<p
      data-target
      style="position: relative; font: 20px/20px serif; white-space: nowrap"
    >
      first <span style="position: relative; top: 14px">second</span> third
      <span style="position: absolute; top: -16px; left: 220px">label</span>
      fourth
    </p>`;
    assert.isFalse(isMultiline(fixture.querySelector('[data-target]')));
  });

  ['rotate(-2deg)', 'skewY(3deg)', 'rotateY(20deg)'].forEach(transform => {
    it(`returns false for a single line in a ${transform} container`, () => {
      fixture.innerHTML = html`
        <div style="perspective: 200px">
          <div style="transform: ${transform}; width: 400px">
            <p data-target style="font: 18px/1.1 Arial">
              Sale ends <strong>Sunday</strong> at noon
            </p>
          </div>
        </div>
      `;
      assert.isFalse(isMultiline(fixture.querySelector('[data-target]')));
    });
  });

  it('returns false for a single line with the rotate property', () => {
    fixture.innerHTML = html`<p
      data-target
      style="rotate: 3deg; font: 18px/1.1 Arial; width: 400px"
    >
      Sale ends <strong>Sunday</strong> at noon
    </p>`;
    assert.isFalse(isMultiline(fixture.querySelector('[data-target]')));
  });

  it('returns false for a single line that ends with preserved spaces', () => {
    fixture.innerHTML = html`<p
      data-target
      style="white-space: pre-wrap; font: 20px/0.8 Arial"
    >
      Some text
    </p>`;
    assert.isFalse(isMultiline(fixture.querySelector('[data-target]')));
  });

  it('returns false for svg text on one line', () => {
    fixture.innerHTML = html`<svg width="300" height="60">
      <text data-target x="10" y="30" style="font: 16px/1 Arial">
        CO
        <tspan dy="4">2</tspan>
        level
      </text>
    </svg>`;
    assert.isFalse(isMultiline(fixture.querySelector('[data-target]')));
  });

  it('returns false for a single line with a raised first letter', () => {
    fixture.innerHTML = html`<style>
        .raised::first-letter {
          vertical-align: 0.3em;
        }
      </style>
      <p data-target class="raised" style="font: 18px/1.2 Georgia">
        Once upon a time
      </p>`;
    assert.isFalse(isMultiline(fixture.querySelector('[data-target]')));
  });

  it('returns false for fallback text in a canvas', () => {
    fixture.innerHTML = html`<canvas
      width="100"
      height="100"
      data-target
      style="font: 16px/1 Arial"
      >Bar chart: sales by month. January 10, February 12, March 9.</canvas
    >`;
    assert.isFalse(isMultiline(fixture.querySelector('[data-target]')));
  });

  describe('with non-text elements', () => {
    it('is true when on a multiple lines', () => {
      fixture.innerHTML = html`
        <p>
          <input /><br />
          <textarea rows="5"></textarea><br />
          <button style="font-size: 20px">I like big buttons</button>
        </p>
      `;
      assert.isTrue(isMultiline(fixture.firstElementChild));
    });

    it('is false when on a single line', () => {
      fixture.innerHTML = html`
        <p>
          <span style="font-size: 12px">Hello</span>
          <input />
          <textarea rows="5"></textarea>
          <button style="font-size: 20px">I like big buttons</button>
        </p>
      `;
      assert.isFalse(isMultiline(fixture.firstElementChild));
    });
  });
});
