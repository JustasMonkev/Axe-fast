describe('text.visible', () => {
  const html = axe.testUtils.html;

  const fixture = document.getElementById('fixture');
  const visibleVirtual = axe.commons.text.visibleVirtual;
  const fontApiSupport = !!document.fonts;

  before(done => {
    if (!fontApiSupport) {
      done();
      return;
    }
    const materialFont = new FontFace(
      'Material Icons',
      'url(https://fonts.gstatic.com/s/materialicons/v48/flUhRq6tzZclQEJ-Vdg-IuiaDsNcIhQ8tQ.woff2)'
    );
    materialFont.load().then(() => {
      document.fonts.add(materialFont);
      done();
    });
  });

  afterEach(() => {
    document.getElementById('fixture').innerHTML = '';
  });

  describe('non-screen-reader', () => {
    it('should not return elements with visibility: hidden', () => {
      fixture.innerHTML = 'Hello<span style="visibility: hidden;">Hi</span>';
      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0]), 'Hello');
    });

    ['transparent', 'rgba(0, 0, 0, 0)', 'rgb(0 0 0 / 0%)'].forEach(color => {
      it(`should exclude text with color: ${color}`, () => {
        fixture.innerHTML = `Hello<span style="color: ${color}">Hi</span>`;
        const tree = axe.utils.getFlattenedTree(fixture);
        assert.equal(visibleVirtual(tree[0]), 'Hello');
      });
    });

    describe('::first-line on transparent text', () => {
      function getText(content, style = '') {
        const vNode = axe.testUtils.queryFixture(`
          <style>#target::first-line { color: black }</style>
          <div id="target" role="button" tabindex="0" aria-label="Cancel"
            style="color: transparent; ${style}">${content}</div>
        `);
        return visibleVirtual(vNode);
      }

      function getButtonText(label, content) {
        const vNode = axe.testUtils.queryFixture(`
          <style>
            button { color: transparent }
            button::first-line { color: black }
          </style>
          <button id="target" aria-label="${label}">${content}</button>
        `);
        return visibleVirtual(vNode);
      }

      function getStyledText(rules) {
        const node = axe.testUtils.queryFixture(`
          <style>
            #target { color: transparent; container-type: inline-size; width: 300px }
            #target::first-line { color: black }
            ${rules}
          </style>
          <div id="target" role="button" aria-label="Open menu now"><span>Open </span><span class="middle">menu </span><span>now</span></div>
        `);
        return visibleVirtual(node);
      }

      it('checks whether the color rule applies to the container', () => {
        assert.equal(
          getStyledText(
            '@container (min-width: 500px) { .middle { color: transparent } }'
          ),
          'Open menu now'
        );
        assert.equal(
          getStyledText(
            '@container (min-width: 200px) { .middle { color: transparent } }'
          ),
          'Open now'
        );
      });

      it('prefers normal unlayered declarations over layered ones', () => {
        assert.equal(
          getStyledText(
            '.middle { color: inherit } @layer base { #target .middle { color: transparent } }'
          ),
          'Open menu now'
        );
      });

      it('uses the declared layer order even when a layer is reopened', () => {
        assert.equal(
          getStyledText(
            '@layer base, theme; @layer theme { .middle { color: inherit } } @layer base { #target .middle { color: transparent } }'
          ),
          'Open menu now'
        );
      });

      it('reverses layer order for important declarations', () => {
        assert.equal(
          getStyledText(
            '@layer base { .middle { color: inherit !important } } #target .middle { color: transparent !important }'
          ),
          'Open menu now'
        );
      });

      it('ranks nested layers inside their enclosing layer', () => {
        assert.equal(
          getStyledText(
            '@layer base { .middle { color: inherit } @layer inner { #target .middle { color: transparent } } }'
          ),
          'Open menu now'
        );
      });

      it('registers layers in a nonmatching container without applying the rules', () => {
        assert.equal(
          getStyledText(
            '@container (min-width: 500px) { @layer a {} } @layer b { #target .middle { color: transparent } } @layer a { .middle { color: inherit } }'
          ),
          'Open now'
        );
      });

      it('rolls revert-layer back to the winning lower layer', () => {
        assert.equal(
          getStyledText(
            '@layer a { #target .middle { color: inherit } } @layer b { .middle { color: transparent } .middle { color: revert-layer } }'
          ),
          'Open menu now'
        );
        assert.equal(
          getStyledText(
            '@layer a { .middle { color: transparent } } @layer b { .middle { color: revert-layer } }'
          ),
          'Open now'
        );
      });

      it('keeps escaped periods inside layer names', () => {
        assert.equal(
          getStyledText(
            '@layer a\\.b {} @layer x { .middle { color: inherit } } @layer a\\.c { #target .middle { color: transparent } }'
          ),
          'Open now'
        );
      });

      it('uses the winning color declaration', () => {
        assert.equal(
          getStyledText(
            '.middle { color: transparent } .middle { color: inherit }'
          ),
          'Open menu now'
        );
        assert.equal(
          getStyledText(
            '#target .middle { color: transparent } .middle { color: inherit }'
          ),
          'Open now'
        );
        assert.equal(
          getStyledText(
            '.middle { color: inherit !important } #target .middle { color: transparent }'
          ),
          'Open menu now'
        );
      });

      it('excludes the second line of a rotated label', () => {
        assert.equal(
          getText(
            'Delete<br>hidden',
            'font: 20px/20px monospace; transform: rotate(90deg)'
          ),
          'Delete'
        );
      });

      it('inherits the first line through a boxless ancestor', () => {
        assert.equal(
          getText('Open <span style="display:contents">menu </span>now'),
          'Open menu now'
        );
      });

      it('sees a break prepended after the virtual tree was built', () => {
        const node = axe.testUtils.queryFixture(
          '<style>#target::first-line { color: black }</style><div id="target" style="color: transparent">Delete</div>'
        );
        node.actualNode.prepend(document.createElement('br'));
        assert.equal(visibleVirtual(node), '');
      });

      it('skips an out-of-flow slot when measuring the first line', () => {
        const node = axe.testUtils.queryShadowFixture(
          '<style>#target::first-line { color: black }</style><div id="target" style="color: transparent; position: relative"><span id="shadow" style="display: contents">Delete<span slot="overlay">hidden</span></span></div>',
          '<slot name="overlay" style="display:block;position:absolute;top:100px"></slot><slot></slot>'
        );
        assert.equal(visibleVirtual(node), 'Delete');
      });

      it('starts the line in a shadow tree before light DOM text', () => {
        const node = axe.testUtils.queryShadowFixture(
          '<style>#target::first-line { color: black }</style><div id="target" style="color: transparent"><span id="shadow" style="display: contents"></span>hidden</div>',
          'Delete<br>'
        );
        assert.equal(visibleVirtual(node), 'Delete');
      });

      it('finds the first line in slot order rather than source order', () => {
        const node = axe.testUtils.queryShadowFixture(
          '<style>#target::first-line { color: black }</style><div id="target" style="color: transparent"><span id="shadow" style="display: contents"><span slot="last">hidden</span>Delete</span></div>',
          '<slot></slot><br><slot name="last"></slot>'
        );
        assert.equal(visibleVirtual(node), 'Delete');
      });

      it('excludes a transparent first letter', () => {
        const vNode = axe.testUtils.queryFixture(`
          <style>
            #target::first-line { color: black }
            #target::first-letter { color: transparent }
          </style>
          <div id="target" style="color: transparent">Delete</div>
        `);
        assert.equal(visibleVirtual(vNode), 'elete');
      });

      it('excludes a second column at the same height', () => {
        assert.equal(
          getText(
            'Delete hidden',
            'font: 20px/20px monospace; column-count: 2; column-gap: 0; column-fill: auto; width: 14ch; height: 20px'
          ),
          'Delete'
        );
      });

      it('measures the current text after a text node shrinks', () => {
        const vNode = axe.testUtils.queryFixture(`
          <style>#target::first-line { color: black }</style>
          <div id="target" style="color: transparent; font: 20px monospace; width: 7ch">An old label that was much longer than the new one</div>
        `);
        assert.include(vNode.children[0].props.nodeValue, 'old');
        vNode.actualNode.firstChild.data = 'Delete hidden';
        assert.equal(visibleVirtual(vNode), 'Delete');
      });

      it('ignores a positioned box covering several lines', () => {
        assert.equal(
          getText(
            '<span style="position:absolute;top:0;width:20px;height:100px"></span>Delete<br>hidden',
            'position: relative'
          ),
          'Delete'
        );
      });

      it('excludes inline text with animated transparent color', () => {
        const vNode = axe.testUtils.queryFixture(`
          <style>
            @keyframes hide { from, to { color: transparent } }
            #target::first-line { color: black }
          </style>
          <div id="target" style="color: transparent"><span style="animation: hide 1s infinite">Delete</span></div>
        `);
        assert.equal(visibleVirtual(vNode), '');
      });

      it('does not sample first-line text with the ordinary contrast color', () => {
        const vNode = axe.testUtils.queryFixture(`
          <style>#target::first-line { color: black }</style>
          <div id="target" style="background: white; color: transparent">Delete</div>
        `);
        assert.equal(visibleVirtual(vNode, false, true), '');
      });

      it('checks animations when a control is named getAnimations', () => {
        assert.equal(
          getText(
            '<form style="display:inline"><input type="hidden" name="getAnimations">Delete</form>'
          ),
          'Delete'
        );
      });

      it('reads the inline form style when a control is named style', () => {
        assert.equal(
          getText(
            '<form style="display:inline"><input type="hidden" name="style">Delete</form>'
          ),
          'Delete'
        );
      });

      it('includes text painted by the first line', () => {
        assert.equal(getText('Delete'), 'Delete');
      });

      it('includes the first line inherited by inline descendants', () => {
        assert.equal(
          getButtonText('Close', '<span>Open menu</span>'),
          'Open menu'
        );
      });

      it('includes first-line text next to a taller icon', () => {
        const icon =
          '<svg width="20" height="20" aria-hidden="true" style="vertical-align: middle"></svg>';
        assert.equal(getButtonText('Open', icon + ' Other'), 'Other');
        assert.equal(getButtonText('Open', icon + ' Other<br>hidden'), 'Other');
      });

      it('excludes later lines inside inline descendants', () => {
        assert.equal(
          getText('<span>Open menu</span>', 'font: 20px monospace; width: 5ch'),
          'Open'
        );
        assert.equal(getText('Open<br><span>hidden</span>'), 'Open');
      });

      it('does not override hidden or independently transparent inline text', () => {
        assert.equal(
          getText(
            'Open<span hidden>hidden</span><span style="color: transparent">hidden</span><span style="-webkit-text-fill-color: transparent">hidden</span>'
          ),
          'Open'
        );
      });

      it('only considers active color rules when checking inherited first-line text', () => {
        const vNode = axe.testUtils.queryFixture(`
          <style media="print">.sheet { color: transparent }</style>
          <style>
            #target { color: transparent }
            #target::first-line { color: black }
            @media print { .paper { color: transparent } }
            @supports (unknown-property: test) { .feature { color: transparent } }
            @media screen { .screen { color: transparent } }
          </style>
          <div id="target"><span class="sheet">A</span><span class="paper">B</span><span class="feature">C</span><span class="screen">D</span></div>
        `);
        assert.equal(visibleVirtual(vNode), 'ABC');
      });

      it('respects transparent inline text styled by a rule', () => {
        const vNode = axe.testUtils.queryFixture(`
          <style>
            #target, .transparent { color: transparent }
            #target::first-line { color: black }
          </style>
          <div id="target"><span>Open</span><span class="transparent">hidden</span></div>
        `);
        assert.equal(visibleVirtual(vNode), 'Open');
      });

      it('excludes text after a line break', () => {
        assert.equal(getText('Delete<br>hidden'), 'Delete');
        assert.equal(getText('<br>hidden'), '');
        assert.equal(getText('Delete\nhidden', 'white-space: pre'), 'Delete');
      });

      it('excludes text that wraps onto the next line', () => {
        assert.equal(
          getText('Delete hidden', 'font: 20px monospace; width: 7ch'),
          'Delete'
        );
      });

      it('respects a transparent text fill', () => {
        assert.equal(
          getText('Delete', '-webkit-text-fill-color: transparent'),
          ''
        );
      });

      it('ignores a first-line style that cannot apply', () => {
        assert.equal(getText('Delete', 'display: inline'), '');
        assert.equal(getText('Delete', 'display: flex'), '');
        assert.equal(getText('Delete', 'visibility: hidden'), '');
        assert.equal(getText('Delete', 'font-size: 0'), '');
      });

      it('ignores a before pseudo-element with no box', () => {
        const vNode = axe.testUtils.queryFixture(`
          <style>
            #target { color: transparent }
            #target::first-line { color: black }
            #target::before { content: ""; display: none }
          </style>
          <div id="target">Delete</div>
        `);
        assert.equal(visibleVirtual(vNode), 'Delete');
      });

      it('respects a nested color rule only inside its parent selector', () => {
        const vNode = axe.testUtils.queryFixture(`
          <style>
            #target { color: transparent }
            #target::first-line { color: black }
            .group { & span { color: transparent } }
          </style>
          <div id="target"><span>Open</span><em class="group"><span>hidden</span></em></div>
        `);
        assert.equal(visibleVirtual(vNode), 'Open');
      });

      it('does not count text after a generated first line', () => {
        const vNode = axe.testUtils.queryFixture(`
          <style>
            #target::first-line { color: black }
            #target::before { content: "Delete\\A"; white-space: pre }
          </style>
          <div id="target" style="color: transparent">hidden</div>
        `);
        assert.equal(visibleVirtual(vNode), '');
      });
    });

    it('should include descendants that override transparent color', () => {
      fixture.innerHTML = html`
        <span style="color: transparent"
          >Hidden<span>Inherited</span
          ><span style="color: black">Visible</span></span
        >
      `;
      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0]), 'Visible');
    });

    it('should include partially transparent text', () => {
      fixture.innerHTML =
        '<span style="color: rgba(0, 0, 0, 0.5)">Hello</span>';
      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0]), 'Hello');
    });

    it('should include transparent text painted by a shadow', () => {
      fixture.innerHTML =
        '<span style="color: transparent; text-shadow: 0 0 0 black">Hello</span>';
      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0]), 'Hello');
    });

    it('should include transparent text with a visible fill', () => {
      fixture.innerHTML =
        '<span style="color: transparent; -webkit-text-fill-color: black">Hello</span>';
      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0]), 'Hello');
    });

    it('should exclude text with a transparent fill', () => {
      fixture.innerHTML =
        '<span style="color: black; -webkit-text-fill-color: transparent">Hello</span>';
      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0]), '');
    });

    [
      '1px black',
      '0.2px rgb(0 0 0 / 50%)',
      '1px currentcolor; -webkit-text-fill-color: transparent; color: black'
    ].forEach(stroke => {
      it(`should include transparent text with the stroke: ${stroke}`, () => {
        fixture.innerHTML = `<b style="color: transparent; -webkit-text-stroke: ${stroke}"><i>Hello</i></b>`;
        const tree = axe.utils.getFlattenedTree(fixture);
        assert.equal(visibleVirtual(tree[0]), 'Hello');
      });
    });

    it('should include transparent text painted by a clipped background', () => {
      fixture.innerHTML =
        '<b style="background: linear-gradient(red, blue); background-clip: text; -webkit-background-clip: text; color: transparent"><i>Hello</i></b>';
      axe.testUtils.flatTreeSetup(fixture);
      assert.equal(visibleVirtual(axe._tree[0]), 'Hello');
    });

    [
      'background: linear-gradient(red, blue)',
      'background: none; background-clip: text; -webkit-background-clip: text'
    ].forEach(background => {
      it(`should exclude transparent text on: ${background}`, () => {
        fixture.innerHTML = `<b style="${background}; color: transparent">Hello</b>`;
        axe.testUtils.flatTreeSetup(fixture);
        assert.equal(visibleVirtual(axe._tree[0]), '');
      });
    });

    ['0 black', '1px transparent', '1px rgb(0 0 0 / 0%)', '1px'].forEach(
      stroke => {
        it(`should exclude transparent text with the stroke: ${stroke}`, () => {
          fixture.innerHTML = `Hello<span style="color: transparent; -webkit-text-stroke: ${stroke}">Hi</span>`;
          const tree = axe.utils.getFlattenedTree(fixture);
          assert.equal(visibleVirtual(tree[0]), 'Hello');
        });
      }
    );

    [
      'color: transparent',
      '-webkit-text-fill-color: transparent',
      'fill: none; stroke: black',
      'fill: transparent; stroke: rgb(0 0 0 / 50%)',
      'fill: url(#gradient)',
      'fill: none; stroke: url(#gradient)'
    ].forEach(style => {
      it(`should include svg text with the style: ${style}`, () => {
        fixture.innerHTML = `<svg><text y="20" style="${style}">Hello</text></svg>`;
        const tree = axe.utils.getFlattenedTree(fixture);
        assert.equal(visibleVirtual(tree[0]), 'Hello');
      });
    });

    [
      'fill: none',
      'fill: transparent',
      'fill-opacity: 0',
      'fill: url(#gradient); fill-opacity: 0',
      'fill: currentcolor; color: transparent',
      'fill: none; stroke: transparent',
      'fill: none; stroke: black; stroke-width: 0',
      'fill: none; stroke: black; stroke-opacity: 0',
      'fill: none; -webkit-text-stroke: 1px black',
      'fill: none; -webkit-text-fill-color: black'
    ].forEach(style => {
      it(`should exclude svg text with the style: ${style}`, () => {
        fixture.innerHTML = `Hello<svg><text y="20" style="${style}">Hi</text></svg>`;
        const tree = axe.utils.getFlattenedTree(fixture);
        assert.equal(visibleVirtual(tree[0]), 'Hello');
      });
    });

    it('includes text with a transparent fill color when colors are forced', () => {
      sinon
        .stub(window, 'matchMedia')
        .withArgs('(forced-colors: active)')
        .returns({ matches: true });
      fixture.innerHTML =
        '<span style="color: black; -webkit-text-fill-color: transparent">Hello</span>';
      const tree = axe.testUtils.flatTreeSetup(fixture);
      const actual = visibleVirtual(tree[0]);
      sinon.restore();
      assert.equal(actual, 'Hello');
    });

    it('should handle implicitly recursive calls', () => {
      fixture.innerHTML = 'Hello<span><span>Hi</span></span>';
      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0]), 'HelloHi');
    });

    it('should handle explicitly recursive calls', () => {
      fixture.innerHTML = 'Hello<span><span>Hi</span></span>';
      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0], null, false), 'HelloHi');
    });

    it('should handle non-recursive calls', () => {
      fixture.innerHTML = 'Hello<span><span>Hi</span></span>';
      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0], null, true), 'Hello');
    });

    it('should know how visibility works', () => {
      fixture.innerHTML = html`
        Hello
        <span style="visibility: hidden;">
          <span style="visibility: visible;">Hi</span>
        </span>
      `;

      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0]), 'Hello Hi');
    });

    it('should not return elements with display: none', () => {
      fixture.innerHTML =
        'Hello<span style="display: none;"><span>Hi</span></span>';

      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0]), 'Hello');
    });

    it('should trim the result', () => {
      fixture.innerHTML =
        '   &nbsp;\u00A0    Hello  &nbsp;\r\n   Hi     \n \n &nbsp; \n   ';
      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0]), 'Hello Hi');
    });

    it('should ignore script and style tags', () => {
      fixture.innerHTML = html`
        <script>
          // hello
        </script>
        <style>
          /*hello */
        </style>
        Hello
      `;

      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0]), 'Hello');
    });

    it('should not take into account position of parents', () => {
      fixture.innerHTML = html`
        <div style="position: absolute; top: -9999px;">
          <div style="position: absolute; top: 10000px;">Hello</div>
        </div>
      `;

      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0]), 'Hello');
    });

    it('should correctly handle slotted elements', () => {
      function createContentSlotted() {
        const group = document.createElement('div');
        group.innerHTML = '<div id="target">Stuff<slot></slot></div>';
        return group;
      }
      function makeShadowTree(node) {
        const root = node.attachShadow({ mode: 'open' });
        const div = document.createElement('div');
        root.appendChild(div);
        div.appendChild(createContentSlotted());
      }
      fixture.innerHTML = '<div><a>hello</a></div>';
      makeShadowTree(fixture.firstChild);
      const tree = axe.utils.getFlattenedTree(fixture.firstChild);
      assert.equal(visibleVirtual(tree[0]), 'Stuffhello');
    });

    it('should treat <br> elements as a space', () => {
      fixture.innerHTML = '<button>button<br>label</button>';
      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0]), 'button label');
    });

    it('should keep a whitespace-only element as a word separator', () => {
      fixture.innerHTML =
        '<a><span>Download</span><span> </span><span>specification</span></a>';
      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0]), 'Download specification');
    });

    it('should keep whitespace at the edge of a child element', () => {
      fixture.innerHTML = '<a><span>Hello </span><span>world</span></a>';
      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0]), 'Hello world');
    });

    it('should collapse whitespace between elements', () => {
      fixture.innerHTML =
        '<span>Hello   &nbsp;\u00A0</span><span>  &nbsp;\r\n   </span>' +
        '<span>     \n \n &nbsp; \nHi</span>';
      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0]), 'Hello Hi');
    });

    it('should separate the text of adjacent block elements', () => {
      fixture.innerHTML = '<a><p>Product</p><p>Details</p></a>';
      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0]), 'Product Details');
    });

    it('should separate the text of a block element from inline text', () => {
      fixture.innerHTML = '<a><span>Product</span><div>Details</div>Page</a>';
      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0]), 'Product Details Page');
    });

    it('should separate the text of nested block elements', () => {
      fixture.innerHTML =
        '<a><div><h3>Product</h3></div><span><p>Details</p></span></a>';
      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0]), 'Product Details');
    });

    it('should separate the text of list items and table cells', () => {
      fixture.innerHTML =
        '<ul><li>Product</li><li>Details</li></ul>' +
        '<table><tr><td>Product</td><td>Details</td></tr></table>';
      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0]), 'Product Details Product Details');
    });

    it('should not separate the text of phrasing elements displayed inline', () => {
      fixture.innerHTML =
        '<a><span style="display: inline">A</span>' +
        '<span style="display: contents">C</span>' +
        '<span style="display: inline-flex">T</span></a>';
      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0]), 'ACT');
    });

    it('should not separate the text of non-phrasing elements displayed inline', () => {
      fixture.innerHTML =
        '<a><div style="display: inline">A</div>' +
        '<div style="display: inline">C</div>' +
        '<div style="display: inline">T</div></a>';
      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0]), 'ACT');
    });

    it('should separate the text of phrasing elements displayed inline-block', () => {
      fixture.innerHTML =
        '<a><span style="display: inline-block">Product</span>' +
        '<span style="display: inline-block">Details</span></a>';
      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0]), 'Product Details');
    });

    it('should treat <hr> elements as a space', () => {
      fixture.innerHTML = '<a>Product<hr>Details</a>';
      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0]), 'Product Details');
    });

    it('should separate the text of phrasing elements displayed as blocks', () => {
      fixture.innerHTML =
        '<a><span style="display: block">Product</span>' +
        '<span style="display: block">Details</span></a>';
      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0]), 'Product Details');
    });

    it('should separate the text of flex items in a column', () => {
      fixture.innerHTML =
        '<a style="display: flex; flex-direction: column">' +
        '<span>Keyboard</span><span>Requires vision</span></a>';
      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0]), 'Keyboard Requires vision');
    });

    it('should not separate text around a block element with no visible text', () => {
      fixture.innerHTML =
        '<a><span>Product</span><div></div>' +
        '<div style="display: none">Hidden</div><span>Details</span></a>';
      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0]), 'ProductDetails');
    });

    it('should separate the text of block elements with hidden siblings', () => {
      fixture.innerHTML =
        '<a><p>Product</p><p style="visibility: hidden">Hidden</p>' +
        '<p>Details</p></a>';
      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0]), 'Product Details');
    });

    it('should separate the text of block elements in shadow DOM', () => {
      const vNode = axe.testUtils.queryShadowFixture(
        '<a id="target"><span id="shadow"></span></a>',
        '<p>Product</p><p>Details</p>'
      );
      assert.equal(visibleVirtual(vNode), 'Product Details');
    });

    it('should separate the text of slotted block elements', () => {
      const vNode = axe.testUtils.queryShadowFixture(
        '<a id="target"><span id="shadow"><p>Product</p><p>Details</p></span></a>',
        '<span><slot></slot></span>'
      );
      assert.equal(visibleVirtual(vNode), 'Product Details');
    });

    it('should not separate words at hidden <br> and <hr> elements', () => {
      [
        'foo<hr hidden>bar',
        'foo<br hidden>bar',
        'foo<span hidden><br></span>bar',
        'foo<div style="display: none"><p>baz</p><hr></div>bar'
      ].forEach(markup => {
        fixture.innerHTML = `<button>${markup}</button>`;
        const [tree] = axe.testUtils.flatTreeSetup(fixture);
        assert.equal(visibleVirtual(tree), 'foobar', markup);
        assert.equal(visibleVirtual(tree, true), 'foobar', markup);
      });
    });

    it('should separate the text of block elements without an actual node', () => {
      const link = new axe.SerialVirtualNode({ nodeName: 'a' });
      link.children = ['Product', 'Details'].map(word => {
        const paragraph = new axe.SerialVirtualNode({ nodeName: 'p' });
        const text = new axe.SerialVirtualNode({
          nodeName: '#text',
          nodeType: 3,
          nodeValue: word
        });
        paragraph.parent = link;
        paragraph.children = [text];
        text.parent = paragraph;
        return paragraph;
      });
      assert.equal(visibleVirtual(link), 'Product Details');
    });

    it('should not separate the text of phrasing elements without an actual node', () => {
      const link = new axe.SerialVirtualNode({ nodeName: 'a' });
      link.children = ['Product', 'Details'].map(word => {
        const span = new axe.SerialVirtualNode({ nodeName: 'span' });
        const text = new axe.SerialVirtualNode({
          nodeName: '#text',
          nodeType: 3,
          nodeValue: word
        });
        span.parent = link;
        span.children = [text];
        text.parent = span;
        return span;
      });
      assert.equal(visibleVirtual(link), 'ProductDetails');
    });

    it('should not separate the text of block elements when not recursing', () => {
      fixture.innerHTML = 'Product<p>Hidden</p>Details';
      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0], false, true), 'ProductDetails');
    });
  });

  describe('screen reader', () => {
    it('should include transparent text for screen readers and accessible names', () => {
      fixture.innerHTML = '<button style="color: transparent">Hello</button>';
      const tree = axe.testUtils.flatTreeSetup(fixture);
      const button = fixture.querySelector('button');
      assert.equal(visibleVirtual(tree[0], true), 'Hello');
      assert.equal(axe.commons.text.accessibleText(button), 'Hello');
    });

    it('should not return elements with visibility: hidden', () => {
      fixture.innerHTML = 'Hello<span style="visibility: hidden;">Hi</span>';

      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0], true), 'Hello');
    });

    it('should know how visibility works', () => {
      fixture.innerHTML = html`
        Hello
        <span style="visibility: hidden;">
          <span style="visibility: visible;">Hi</span>
        </span>
      `;

      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0], true), 'Hello Hi');
    });

    it('should not return elements with display: none', () => {
      fixture.innerHTML =
        'Hello<span style="display: none;"><span>Hi</span></span>';

      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0], true), 'Hello');
    });

    it('should trim the result', () => {
      fixture.innerHTML =
        '   &nbsp;\u00A0    Hello  &nbsp;\r\n   Hi     \n \n &nbsp; \n   ';
      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0], true), 'Hello Hi');
    });

    it('should keep a whitespace-only element as a word separator', () => {
      fixture.innerHTML =
        '<a><span>Download</span><span> </span><span>specification</span></a>';
      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0], true), 'Download specification');
    });

    it('should keep whitespace at the edge of a child element', () => {
      fixture.innerHTML = '<a><span>Hello </span><span>world</span></a>';
      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0], true), 'Hello world');
    });

    it('should collapse whitespace between elements', () => {
      fixture.innerHTML =
        '<span>Hello   &nbsp;\u00A0</span><span>  &nbsp;\r\n   </span>' +
        '<span>     \n \n &nbsp; \nHi</span>';
      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0], true), 'Hello Hi');
    });

    it('should separate the text of adjacent block elements', () => {
      fixture.innerHTML = '<a><p>Product</p><p>Details</p></a>';
      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0], true), 'Product Details');
    });

    it('should not separate the text of phrasing elements displayed inline', () => {
      fixture.innerHTML =
        '<a><span style="display: inline">A</span>' +
        '<span style="display: contents">C</span>' +
        '<span style="display: inline-flex">T</span></a>';
      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0], true), 'ACT');
    });

    it('should not separate the text of non-phrasing elements displayed inline', () => {
      fixture.innerHTML =
        '<a><div style="display: inline">A</div>' +
        '<div style="display: inline">C</div>' +
        '<div style="display: inline">T</div></a>';
      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0], true), 'ACT');
    });

    it('should separate the text of phrasing elements displayed as blocks', () => {
      fixture.innerHTML =
        '<a><span style="display: block">Product</span>' +
        '<span style="display: block">Details</span></a>';
      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0], true), 'Product Details');
    });

    it('should separate the text of flex items in a column', () => {
      fixture.innerHTML =
        '<a style="display: flex; flex-direction: column">' +
        '<span>Keyboard</span><span>Requires vision</span></a>';
      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0], true), 'Keyboard Requires vision');
    });

    it('should separate the text of block elements around aria-hidden content', () => {
      fixture.innerHTML =
        '<a><p>Product</p><p aria-hidden="true">Hidden</p><p>Details</p></a>';
      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0], true), 'Product Details');
    });

    it('should ignore script and style tags', () => {
      fixture.innerHTML = html`
        <script>
          // hello
        </script>
        <style>
          /*hello */
        </style>
        Hello
      `;

      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0], true), 'Hello');
    });

    it('should not consider offscreen text as hidden (position)', () => {
      fixture.innerHTML = html`
        <div style="position: absolute; top: -9999px;">
          <div>Hello</div>
        </div>
      `;

      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0], true), 'Hello');
    });

    it('should not consider offscreen text as hidden (text-indent)', () => {
      fixture.innerHTML = html`
        <div style="text-indent: -9999px;">Hello</div>
      `;

      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0], true), 'Hello');
    });
  });

  describe('options', () => {
    (fontApiSupport ? it : it.skip)(
      'should exclude icon ligature text when ignoreIconLigature is true',
      () => {
        fixture.innerHTML =
          '<button>next page <span style="font-family: \'Material Icons\'">delete</span></button>';
        const tree = axe.utils.getFlattenedTree(fixture);
        assert.equal(
          visibleVirtual(tree[0], false, false, {
            ignoreIconLigature: true,
            pixelThreshold: 0.1,
            occurrenceThreshold: 3
          }),
          'next page'
        );
      }
    );

    (fontApiSupport ? it : it.skip)(
      'should not exclude icon ligature text when ignoreIconLigature is false',
      () => {
        fixture.innerHTML =
          '<button>next page <span style="font-family: \'Material Icons\'">delete</span></button>';
        const tree = axe.utils.getFlattenedTree(fixture);
        assert.equal(
          visibleVirtual(tree[0], false, false, {
            ignoreIconLigature: false,
            pixelThreshold: 0.1,
            occurrenceThreshold: 3
          }),
          'next page delete'
        );
      }
    );
  });

  describe('options.excludedDescendantRoleTypesFromLabel', () => {
    const queryFixture = axe.testUtils.queryFixture;
    const excludedDescendantRoleTypesFromLabel = ['widget', 'composite'];

    it('omits the text of descendants whose role type is excluded', () => {
      const vNode = queryFixture(html`
        <div id="target" role="link">
          <span>Documents</span>
          <span role="button">Edit</span>
        </div>
      `);
      assert.equal(
        visibleVirtual(vNode, false, false, {
          excludedDescendantRoleTypesFromLabel
        }),
        'Documents'
      );
    });

    it('omits the whole subtree of an excluded descendant', () => {
      const vNode = queryFixture(html`
        <div id="target" role="link">
          <span>Documents</span>
          <ul role="menu">
            <li><span>Report</span></li>
          </ul>
        </div>
      `);
      assert.equal(
        visibleVirtual(vNode, false, false, {
          excludedDescendantRoleTypesFromLabel
        }),
        'Documents'
      );
    });

    it('keeps descendant text when excludedDescendantRoleTypesFromLabel is not set', () => {
      const vNode = queryFixture(html`
        <div id="target">
          <span>Documents</span>
          <span role="button">Edit</span>
        </div>
      `);
      assert.equal(visibleVirtual(vNode), 'Documents Edit');
    });

    it('keeps descendant text when the element itself does not have an excluded role type', () => {
      const vNode = queryFixture(html`
        <div id="target">
          <span>Documents</span>
          <span role="button">Edit</span>
        </div>
      `);
      assert.equal(
        visibleVirtual(vNode, false, false, {
          excludedDescendantRoleTypesFromLabel
        }),
        'Documents Edit'
      );
    });

    it('keeps the text of excluded role types nested deeper inside an element without an excluded role type', () => {
      const vNode = queryFixture(html`
        <div id="target">
          <span>Documents</span>
          <div><span role="button">Edit</span></div>
        </div>
      `);
      assert.equal(
        visibleVirtual(vNode, false, false, {
          excludedDescendantRoleTypesFromLabel
        }),
        'Documents Edit'
      );
    });

    it('omits excluded descendants nested below other elements', () => {
      const vNode = queryFixture(html`
        <div id="target" role="link">
          <span>Documents</span>
          <div>
            <ul role="group">
              <li role="treeitem">Report</li>
            </ul>
          </div>
        </div>
      `);
      assert.equal(
        visibleVirtual(vNode, false, false, {
          excludedDescendantRoleTypesFromLabel
        }),
        'Documents'
      );
    });

    it('omits native controls by their implicit role', () => {
      const vNode = queryFixture(html`
        <div id="target" role="link">
          Size
          <select>
            <option>Small</option>
          </select>
          <button>Go</button>
        </div>
      `);
      assert.equal(
        visibleVirtual(vNode, false, false, {
          excludedDescendantRoleTypesFromLabel
        }),
        'Size'
      );
    });

    it('does not exclude the element itself when its role type is excluded', () => {
      const vNode = queryFixture(html`
        <div id="target" role="button">Save</div>
      `);
      assert.equal(
        visibleVirtual(vNode, false, false, {
          excludedDescendantRoleTypesFromLabel
        }),
        'Save'
      );
    });

    it('omits descendants whose fallback role list resolves to an excluded role type', () => {
      const vNode = queryFixture(html`
        <div id="target" role="link">
          <span>Docs</span>
          <div role="foo button">First</div>
          <div role="button foo">Second</div>
        </div>
      `);
      assert.equal(
        visibleVirtual(vNode, false, false, {
          excludedDescendantRoleTypesFromLabel
        }),
        'Docs'
      );
    });

    it('keeps the text of a group that holds no widgets', () => {
      const vNode = queryFixture(html`
        <div id="target" role="link">
          <span>Docs</span>
          <div role="group">Set</div>
          <fieldset>Field</fieldset>
        </div>
      `);
      assert.equal(
        visibleVirtual(vNode, false, false, {
          excludedDescendantRoleTypesFromLabel
        }),
        'Docs Set Field'
      );
    });

    it('keeps the body of a details element but omits its summary, a button', () => {
      const vNode = queryFixture(html`
        <div id="target" role="link">
          <span>Docs</span>
          <details open>
            <summary>Sum</summary>
            Body
          </details>
        </div>
      `);
      assert.equal(
        visibleVirtual(vNode, false, false, {
          excludedDescendantRoleTypesFromLabel
        }),
        'Docs Body'
      );
    });

    it('adds a word break for a displayed excluded descendant holding whitespace', () => {
      const vNode = queryFixture(html`
        <div id="target" role="link">
          Save<span role="button"> </span>report
        </div>
      `);
      assert.equal(
        visibleVirtual(vNode, false, false, {
          excludedDescendantRoleTypesFromLabel
        }),
        'Save report'
      );
    });

    it('adds a word break for a displayed empty excluded descendant', () => {
      const vNode = queryFixture(html`
        <div id="target" role="link">Save<span role="button"></span>report</div>
      `);
      assert.equal(
        visibleVirtual(vNode, false, false, {
          excludedDescendantRoleTypesFromLabel
        }),
        'Save report'
      );
    });

    [
      ['type="file"', 'Start end'],
      ['type="hidden"', 'Startend'],
      ['type="file" role="group"', 'Startend']
    ].forEach(([attributes, expected]) => {
      it(`respects widget boundaries for <input ${attributes}>`, () => {
        const vNode = queryFixture(
          `<div id="target" role="button">Start<input ${attributes}>end</div>`
        );
        assert.equal(
          visibleVirtual(vNode, false, false, {
            excludedDescendantRoleTypesFromLabel
          }),
          expected
        );
      });
    });

    it('adds no word break for a hidden excluded descendant', () => {
      const vNode = queryFixture(html`
        <div id="target" role="link">
          Save<span role="button" style="display:none"> </span>report
        </div>
      `);
      assert.equal(
        visibleVirtual(vNode, false, false, {
          excludedDescendantRoleTypesFromLabel
        }),
        'Savereport'
      );
    });
  });
});
