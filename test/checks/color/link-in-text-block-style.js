describe('link-in-text-block-style', () => {
  const html = axe.testUtils.html;
  const fixture = document.getElementById('fixture');
  let styleElm;

  const checkContext = axe.testUtils.MockCheckContext();

  const { queryFixture } = axe.testUtils;
  const linkInBlockStyleCheck = axe.testUtils.getCheckEvaluate(
    'link-in-text-block-style'
  );

  before(() => {
    styleElm = document.createElement('style');
    document.head.appendChild(styleElm);
  });

  const defaultStyle = {
    color: 'black',
    textDecoration: 'none'
  };

  beforeEach(() => {
    createStyleString('p', defaultStyle);
  });

  afterEach(() => {
    fixture.innerHTML = '';
    styleElm.innerHTML = '';
    checkContext.reset();
  });

  after(() => {
    styleElm.parentNode.removeChild(styleElm);
  });

  function createStyleString(selector, outerStyle) {
    // Merge style with the default
    const styleObj = {};
    for (const prop in defaultStyle) {
      if (defaultStyle.hasOwnProperty(prop)) {
        styleObj[prop] = defaultStyle[prop];
      }
    }
    for (const prop in outerStyle) {
      if (outerStyle.hasOwnProperty(prop)) {
        styleObj[prop] = outerStyle[prop];
      }
    }

    const cssLines = Object.keys(styleObj)
      .map(prop => {
        // Make camelCase prop dash separated
        const cssPropName = prop
          .trim()
          .split(/(?=[A-Z])/g)
          .reduce((name, propPiece) => {
            if (!name) {
              return propPiece;
            } else {
              return `${name}-${propPiece.toLowerCase()}`;
            }
          }, null);

        // Return indented line of style code
        return `  ${cssPropName}:${styleObj[prop]};`;
      })
      .join('\n');

    // Add to the style element
    styleElm.innerHTML += `${selector} {
${cssLines}
}
`;
  }

  function getLinkElm(linkStyle) {
    // Get a random id and build the style strings
    const linkId = `linkid-${Math.floor(Math.random() * 100000)}`;
    const parId = `parid-${Math.floor(Math.random() * 100000)}`;

    createStyleString(`#${linkId}`, linkStyle);
    createStyleString(`#${parId}`, {});

    fixture.innerHTML += `<p id="${parId}"> Text 
      <a href="/" id="${linkId}">link</a>
      </p>`;
    axe.testUtils.flatTreeSetup(fixture);
    return document.getElementById(linkId);
  }

  describe('link default state', () => {
    beforeEach(() => {
      createStyleString('a', {
        textDecoration: 'none'
      });
    });

    it('passes the selected node and closest ancestral block element', () => {
      fixture.innerHTML = html`
        <div> <span style="display:block; id="parent">
          <p style="display:inline"><a href="" id="link">
             link text 
          </a> inside block </p> inside block
        </span> outside block </div>
      `;

      axe.testUtils.flatTreeSetup(fixture);
      const linkElm = document.getElementById('link');

      assert.isFalse(linkInBlockStyleCheck.call(checkContext, linkElm));
    });

    it('works with the block outside the shadow tree', () => {
      const parentElm = document.createElement('div');
      const shadow = parentElm.attachShadow({ mode: 'open' });
      shadow.innerHTML =
        '<a href="" style="text-decoration:underline;">Link</a>';
      const linkElm = shadow.querySelector('a');
      fixture.appendChild(parentElm);

      axe.testUtils.flatTreeSetup(fixture);

      assert.isTrue(linkInBlockStyleCheck.call(checkContext, linkElm));
    });

    it('works with the link inside the shadow tree slot', () => {
      const div = document.createElement('div');
      div.setAttribute('style', 'text-decoration:none;');
      div.innerHTML = '<a href="" style="text-decoration:underline;">Link</a>';
      const shadow = div.attachShadow({ mode: 'open' });
      shadow.innerHTML = '<p><slot></slot></p>';
      fixture.appendChild(div);

      axe.testUtils.flatTreeSetup(fixture);
      const linkElm = div.querySelector('a');

      assert.isTrue(linkInBlockStyleCheck.call(checkContext, linkElm));
    });
  });

  describe('links distinguished through style', () => {
    it('returns false if link style matches parent', () => {
      const linkElm = getLinkElm({});
      assert.isFalse(linkInBlockStyleCheck.call(checkContext, linkElm));
      assert.equal(checkContext._relatedNodes[0], linkElm.parentNode);
      assert.isNull(checkContext._data);
    });

    it('returns true if link has underline', () => {
      const linkElm = getLinkElm({
        textDecoration: 'underline'
      });
      assert.isTrue(linkInBlockStyleCheck.call(checkContext, linkElm));
      assert.equal(checkContext._relatedNodes[0], linkElm.parentNode);
      assert.isNull(checkContext._data);
    });

    it('returns undefined when the link has a :before pseudo element', () => {
      const link = queryFixture(html`
        <style>
          a:before {
            content: '🔗';
          }
          a {
            text-decoration: none;
          }
        </style>
        <p>A <a href="#" id="target">link</a> inside a block of text</p>
      `).actualNode;
      const result = linkInBlockStyleCheck.call(checkContext, link);
      assert.isUndefined(result);
      assert.deepEqual(checkContext._data, { messageKey: 'pseudoContent' });
      assert.equal(checkContext._relatedNodes[0], link.parentNode);
    });

    it('returns undefined when the link has a :after pseudo element', () => {
      const link = queryFixture(html`
        <style>
          a:after {
            content: '';
          }
          a {
            text-decoration: none;
          }
        </style>
        <p>A <a href="#" id="target">link</a> inside a block of text</p>
      `).actualNode;
      const result = linkInBlockStyleCheck.call(checkContext, link);
      assert.isUndefined(result);
      assert.deepEqual(checkContext._data, { messageKey: 'pseudoContent' });
      assert.equal(checkContext._relatedNodes[0], link.parentNode);
    });

    it('does not return undefined when the pseudo element content is none', () => {
      const link = queryFixture(html`
        <style>
          a:after {
            content: none;
            position: absolute;
          }
          a {
            text-decoration: none;
          }
        </style>
        <p>A <a href="#" id="target">link</a> inside a block of text</p>
      `).actualNode;
      const result = linkInBlockStyleCheck.call(checkContext, link);
      assert.isFalse(result);
    });
  });

  describe('links distinguished through a wrapper', () => {
    function check(content) {
      const link = queryFixture(html`
        <style>
          a {
            text-decoration: none;
          }
        </style>
        <p>Some text ${content} and more text</p>
      `).actualNode;
      return linkInBlockStyleCheck.call(checkContext, link);
    }
    const link = '<a href="#" id="target">link</a>';

    [
      ['an underline', 'text-decoration: underline'],
      ['a border', 'border-bottom: 1px solid'],
      ['an outline', 'outline: 1px solid'],
      ['a box-shadow', 'box-shadow: 0 1px black'],
      ['a background image', 'background-image: linear-gradient(red, blue)']
    ].forEach(([name, style]) => {
      it(`returns true if the wrapper has ${name}`, () => {
        assert.isTrue(check(`<span style="${style}">${link}</span>`));
      });
    });

    it('returns true if an outer wrapper is underlined', () => {
      assert.isTrue(check(`<u><span>${link}</span></u>`));
    });

    it('returns true if the wrapper also has punctuation, other links and hidden text', () => {
      assert.isTrue(
        check(
          `<u>${link}, <a href="#">other</a>.<i style="display:none">x</i></u>`
        )
      );
    });

    it('returns false if the wrapper has other text', () => {
      assert.isFalse(check(`<u>underlined ${link}</u>`));
    });

    it('returns false if the wrapper has other text in a shadow tree', () => {
      fixture.innerHTML =
        '<p>Some text <span style="border-bottom: 1px solid"></span> and more text</p>';
      const shadow = fixture
        .querySelector('span')
        .attachShadow({ mode: 'open' });
      shadow.innerHTML = `other text <a href="#" style="text-decoration: none">link</a>`;
      axe.testUtils.flatTreeSetup(fixture);
      assert.isFalse(
        linkInBlockStyleCheck.call(checkContext, shadow.querySelector('a'))
      );
    });

    it('returns false if the link resets the bold font of the wrapper', () => {
      assert.isFalse(
        check(
          '<b><a href="#" id="target" style="font-weight: normal">link</a></b>'
        )
      );
    });

    it('returns false if the wrapper has a transparent border', () => {
      assert.isFalse(
        check(
          `<span style="border-bottom: 1px solid transparent">${link}</span>`
        )
      );
    });

    it('returns false if the wrapper has no box', () => {
      assert.isFalse(
        check(
          `<span style="display: contents; border-bottom: 1px solid">${link}</span>`
        )
      );
    });
  });

  describe('links distinguished through graphics', () => {
    function check(content) {
      const link = queryFixture(html`
        <p>
          Some text
          <a href="#" id="target" style="text-decoration: none"
            >${content} link</a
          >
          and more text
        </p>
      `).actualNode;
      return linkInBlockStyleCheck.call(checkContext, link);
    }

    [
      '<img width="16" height="16" alt="">',
      '<svg width="16" height="16"></svg>',
      '<canvas width="16" height="16"></canvas>',
      '<object width="16" height="16"></object>',
      '<span role="img" aria-label="link">&#x1F517;</span>'
    ].forEach(graphic => {
      it(`returns true for ${graphic}`, () => {
        assert.isTrue(check(graphic));
      });
    });

    it('returns false for a hidden graphic', () => {
      assert.isFalse(
        check('<svg width="16" height="16" style="display: none"></svg>')
      );
    });

    it('returns false for a 1px image', () => {
      assert.isFalse(check('<img width="1" height="1" alt="">'));
    });

    it('returns false for a graphic next to the link', () => {
      const link = queryFixture(html`
        <p>
          Some text <svg width="16" height="16"></svg>
          <a href="#" id="target" style="text-decoration: none">link</a>
        </p>
      `).actualNode;
      assert.isFalse(linkInBlockStyleCheck.call(checkContext, link));
    });
  });
});
