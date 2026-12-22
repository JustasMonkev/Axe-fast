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
      '<g filter="url(#blur)"><rect x="150" width="20" height="20" /></g>'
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
      '<defs><rect width="200" height="50" /></defs>'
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
