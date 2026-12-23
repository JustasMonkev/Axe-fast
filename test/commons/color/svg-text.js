describe('color.svgText', () => {
  const html = axe.testUtils.html;
  const { getBackgroundColor, incompleteData } = axe.commons.color;
  const { queryFixture } = axe.testUtils;

  afterEach(() => {
    incompleteData.clear();
    sinon.restore();
  });

  function getMessageKey(vNode) {
    const bgColor = getBackgroundColor(vNode.actualNode, []);
    return bgColor === null ? incompleteData.get('bgColor') : null;
  }

  describe('background color', () => {
    const svgWith = (shape, textAttr = '') =>
      queryFixture(
        `<svg width="200" height="50">${shape}<text id="target" x="10" y="30" ${textAttr}>Hello</text></svg>`
      );

    it('is known without shapes', () => {
      assert.isNull(getMessageKey(svgWith('')));
    });

    [
      '<rect width="200" height="50" fill="none" stroke="#000" />',
      '<image width="200" height="50" fill="none" />',
      '<foreignObject width="200" height="50" fill="none"></foreignObject>',
      '<line x2="200" y1="28" y2="28" stroke="#000" />',
      '<line x2="200" y1="10" y2="10" stroke="#000" stroke-width="30" />',
      '<marker id="marker"></marker><path d="M150 0H160" fill="none" marker-end="url(#marker)" />',
      '<g style="marker-start: url(#marker)"><line x1="150" x2="160" stroke="#000" /></g>',
      '<rect x="150" width="20" height="20" style="filter: drop-shadow(0 0 90px #000)" />',
      '<g filter="url(#blur)"><rect x="150" width="20" height="20" /></g>',
      '<g transform="scale(.1)"><path d="M0 0H2000" stroke="#000" stroke-width="80" vector-effect="non-scaling-stroke" /></g>',
      '<svg viewBox="0 0 2000 500"><path d="M0 0H2000" stroke="#000" stroke-width="80" vector-effect="non-scaling-stroke" /></svg>',
      '<svg viewBox="0 0 2000 500"><path d="M0 0H2000" stroke="#000" stroke-width="40%" /></svg>',
      '<line x2="200" stroke="#000" style="stroke-width: calc(50% + 1px)" />',
      '<path d="M150 20L90 25L150 30" fill="none" stroke="#000" stroke-width="10" stroke-miterlimit="20" />',
      '<defs><line id="used" x2="200" stroke="#000" stroke-width="50" /></defs><use href="#used" />',
      '<defs><line id="used" x2="200" stroke-width="50" /></defs><use href="#used" stroke="#000" />',
      '<defs><g id="used"><line x2="200" stroke="#000" stroke-width="50" /></g></defs><use href="#used" />',
      '<text x="10" y="30" stroke="#000" stroke-width="10">Hello</text>',
      '<text x="10" y="30" fill="none" stroke="#000">Hello</text>',
      '<text><tspan x="10" y="30" stroke="#000" stroke-width="10">Hello</tspan></text>',
      '<text x="60" y="30" stroke="#000" stroke-width="50">Hello</text>',
      '<text x="150" y="30" style="filter: drop-shadow(0 0 90px #000)">Hello</text>',
      '<text x="11" y="31">Hello</text>',
      '<text font-size="60" y="45">Hello</text>',
      '<text font-size="30" x="8" y="36">1</text>',
      '<text font-size="30" x="36" y="36">1</text>',
      '<text transform="translate(20 50) rotate(-45)">Hello</text>',
      '<path d="M150 20 90 25 150 30" fill="none" stroke="#000" stroke-width="10" stroke-miterlimit="20" />',
      '<symbol id="used" viewBox="0 0 10 10"><path d="M0 0H10" stroke="#000" stroke-width="8" /></symbol><use href="#used" width="200" height="200" />',
      '<symbol id="used" viewBox="0 0 10 10"><path d="M0 0H10" /></symbol><use href="#used" width="200" height="200" stroke="#000" stroke-width="8" />',
      '<symbol id="used" viewBox="0 0 10 10" preserveAspectRatio="xMidYMin slice"><path d="M0 0H10" stroke="#000" stroke-width="8" /></symbol><use href="#used" width="200" height="50" />',
      '<defs><g id="used"><g transform="scale(20)"><path d="M0 0H10" stroke="#000" stroke-width="2" /></g></g></defs><use href="#used" />',
      '<defs><g id="used"><g style="transform: scale(20)"><path d="M0 0H10" stroke="#000" stroke-width="2" /></g></g></defs><use href="#used" />',
      '<filter id="wide" x="-5" width="10"></filter><text x="150" y="30" filter="url(#wide)">Hello</text>',
      '<filter id="wide" filterUnits="userSpaceOnUse" width="200" height="50"></filter><text x="150" y="30" filter="url(#wide)">Hello</text>'
    ].forEach(shape => {
      it(`is unknown on top of ${shape}`, () => {
        assert.equal(getMessageKey(svgWith(shape)), 'imgNode');
      });
    });

    [
      '<rect x="150" width="20" height="20" />',
      '<rect width="200" height="50" style="display: none" />',
      '<rect width="200" height="50" style="visibility: hidden" />',
      '<mask><rect width="200" height="50" /></mask>',
      '<defs><rect width="200" height="50" /></defs>',
      '<path d="M0 0H200" stroke="#000" stroke-width="5" vector-effect="non-scaling-stroke" />',
      '<g transform="scale(10)"><path d="M0 0H20" stroke="#000" stroke-width="5" vector-effect="non-scaling-stroke" /></g>',
      '<defs><line id="used" x2="200" stroke="#000" /></defs><use href="#used" />',
      '<foreignObject width="1" height="1"><p><use>a</use><path>b</path></p></foreignObject>',
      '<g opacity="0"><rect width="200" height="50" /></g>',
      '<g opacity="0"><text x="10" y="30">Hello</text></g>',
      '<text x="10" y="30" fill="none" stroke-width="10">Hello</text>',
      '<text x="10" y="30" stroke="#000" style="visibility: hidden">Hello</text>',
      '<text stroke="#000" style="display: none">Hello</text>',
      '<defs><text x="10" y="30" stroke="#000">Hello</text></defs>',
      '<text x="10" y="12" stroke="#000">Hello</text>',
      '<text x="10" y="16">Hello</text>',
      '<text x="150" y="30" stroke="#000" stroke-width="10">Hello</text>',
      '<text font-size="60" x="10" y="75">Hello</text>',
      '<defs><path id="ring" d="M-62 25A90 90 0 1 1 -62 26" /></defs><text><textPath href="#ring">This text goes around the other text and never gets close to it, not even here</textPath></text>',
      '<defs><path id="ring" d="M-62 25A90 90 0 0 1 118 25" /></defs><text><textPath href="#ring">This text goes around the other text, but it does not fit on the short line that it has to follow</textPath></text>',
      '<path d="M0 0H200" stroke="#000" stroke-width="8" />',
      '<path d="M0 0L200 0" stroke="#000" stroke-width="8" />',
      '<path d="M0 0 200 0" stroke="#000" stroke-width="8" />',
      '<path d="M0 0C50 -20 150 -20 200 0" fill="none" stroke="#000" stroke-width="8" />',
      '<path d="M20 -50h50v50h-50z" fill="none" stroke="#000" stroke-width="8" />',
      '<path d="M30 -60a30 30 0 0 1 0 60a30 30 0 0 1 0 -60" fill="none" stroke="#000" stroke-width="8" />',
      '<polyline points="0,0 200,0" stroke="#000" stroke-width="8" />',
      '<line x2="200" stroke="#000" stroke-width="1%" />',
      '<line x2="200" stroke="#000" style="stroke-width: calc(1% + 1px)" />',
      '<symbol id="used" viewBox="0 0 10 10"><path d="M0 0H10" stroke="#000" /></symbol><use href="#used" x="60" width="10" />',
      '<text x="150" y="30" style="filter: drop-shadow(0 1px 1px #000)">Hello</text>',
      '<filter id="shadow"></filter><text x="150" y="30" filter="url(#shadow)">Hello</text>',
      '<g style="filter: brightness(2)"><rect x="150" width="20" height="20" /></g>'
    ].forEach(shape => {
      it(`ignores ${shape}`, () => {
        assert.isNull(getMessageKey(svgWith(shape)));
      });
    });

    [
      'fill="none"',
      'fill="url(#gradient)"',
      'stroke="#000"',
      'filter="url(#filter)"',
      'style="filter: invert(1)"',
      'mask="url(#mask)"',
      'style="background-color: #000"'
    ].forEach(attr => {
      it(`is unknown for text with ${attr}`, () => {
        assert.equal(getMessageKey(svgWith('', attr)), 'imgNode');
      });
    });

    it('is unknown on top of a shape of an outer svg', () => {
      const vNode = queryFixture(html`
        <svg width="200" height="50">
          <rect width="200" height="50" />
          <svg width="200" height="50">
            <text id="target" x="10" y="30">Hello</text>
          </svg>
        </svg>
      `);
      assert.equal(getMessageKey(vNode), 'imgNode');
    });

    it('is unknown on top of text of the parent', () => {
      const vNode = queryFixture(html`
        <svg width="200" height="50">
          <text x="10" y="30" stroke="#000" stroke-width="10">
            Hello
            <tspan id="target" x="10" stroke="none">Hello</tspan>
          </text>
        </svg>
      `);
      assert.equal(getMessageKey(vNode), 'imgNode');
    });

    it('ignores the stroke of the text next to it', () => {
      const vNode = queryFixture(html`
        <svg width="200" height="50">
          <text id="target" x="10" y="30">
            Hello
            <tspan stroke="#000">big</tspan>
            world
          </text>
        </svg>
      `);
      assert.isNull(getMessageKey(vNode));
    });

    [
      '<text transform="translate(20 80) rotate(-45)">Hello world and more</text>',
      '<text transform="rotate(30) scale(1 0)">Hello world</text>'
    ].forEach(text => {
      it(`ignores ${text} with the text in its corner`, () => {
        const vNode = svgWith(text, 'transform="translate(0 0)"');
        assert.isNull(getMessageKey(vNode));
      });
    });

    it('ignores labels that are rotated the same way', () => {
      const vNode = queryFixture(html`
        <svg width="300" height="150" font-size="12">
          <text transform="translate(100 60) rotate(-45)" text-anchor="end">
            Customer support
          </text>
          <text
            id="target"
            transform="translate(125 60) rotate(-45)"
            text-anchor="end"
          >
            Human resources
          </text>
        </svg>
      `);
      assert.isNull(getMessageKey(vNode));
    });

    it('ignores the rest of a long text', () => {
      const words = 'Hello world, this is a long text. '.repeat(4);
      const vNode = queryFixture(html`
        <svg width="1200" height="50" font-size="6">
          <text x="10" y="30">
            ${words}
            <tspan id="target">part</tspan>
            ${words}
          </text>
        </svg>
      `);
      assert.isNull(getMessageKey(vNode));
    });

    it('is unknown on top of a long text', () => {
      const words = 'Hello world, this is a long text. '.repeat(8);
      const vNode = queryFixture(html`
        <svg width="1200" height="50" font-size="6">
          <text x="10" y="30">${words}</text>
          <text id="target" x="403" y="31">Hi</text>
        </svg>
      `);
      assert.equal(getMessageKey(vNode), 'imgNode');
    });

    it('ignores text painted on top of a part of it', () => {
      const vNode = queryFixture(html`
        <svg width="200" height="50">
          <text id="target" x="10" y="30">Hello</text>
          <text font-size="30" x="8" y="36">1</text>
        </svg>
      `);
      assert.isNull(getMessageKey(vNode));
    });

    it('works in a form with a control named parentElement', () => {
      const vNode = queryFixture(html`
        <form>
          <input name="parentElement" />
          <svg width="200" height="50">
            <foreignObject x="150" width="50" height="50">
              <form>
                <input name="parentElement" />
                <svg width="10" height="10"><rect width="5" height="5" /></svg>
              </form>
            </foreignObject>
            <text id="target" x="10" y="30">Hello</text>
          </svg>
        </form>
      `);
      assert.isNull(getMessageKey(vNode));
    });

    it('is unknown on top of a non-scaling stroke that the page scales up', () => {
      const vNode = queryFixture(html`
        <svg
          width="100"
          height="30"
          style="display: block; transform: scale(5); transform-origin: 0 0"
        >
          <g transform="scale(.1)">
            <path
              d="M0 0H1000"
              stroke="#000"
              stroke-width="30"
              vector-effect="non-scaling-stroke"
            />
          </g>
          <text id="target" x="10" y="20" font-size="10">Hello</text>
        </svg>
      `);
      assert.equal(getMessageKey(vNode), 'imgNode');
    });

    it('is unknown when colors are forced', () => {
      sinon.stub(window, 'matchMedia').returns({ matches: true });
      assert.equal(getMessageKey(svgWith('')), 'imgNode');
    });

    it('still treats the svg as an image for other text', () => {
      const text = svgWith('');
      const span = document.createElement('span');
      span.id = 'over';
      span.textContent = 'Hello';
      span.style = 'position: absolute; left: 10px; top: 10px';
      const parent = text.actualNode.ownerSVGElement.parentNode;
      parent.style = 'position: relative';
      parent.appendChild(span);
      axe.testUtils.flatTreeSetup(parent);
      getBackgroundColor(text.actualNode, []);
      assert.isNull(getBackgroundColor(span, []));
      assert.equal(incompleteData.get('bgColor'), 'imgNode');
      parent.removeAttribute('style');
    });
  });
});
