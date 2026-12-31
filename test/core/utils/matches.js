describe('utils.matches', () => {
  const matches = axe.utils.matches;
  const { queryFixture, html, fixture } = axe.testUtils;
  const convertSelector = axe._thisWillBeDeletedDoNotUse.utils.convertSelector;

  describe('tag', () => {
    it('returns true if tag matches', () => {
      const virtualNode = queryFixture('<h1 id="target">foo</h1>');
      assert.isTrue(matches(virtualNode, 'h1'));
    });

    it('returns false if the tag does not match', () => {
      const virtualNode = queryFixture('<h1 id="target">foo</h1>');
      assert.isFalse(matches(virtualNode, 'div'));
    });

    it('is case sensitive for XHTML', () => {
      const virtualNode = queryFixture('<H1 id="target">foo</H1>');
      delete virtualNode._cache.props;
      virtualNode._isXHTML = true;
      assert.isFalse(matches(virtualNode, 'h1'));
    });

    it('is case insensitive for HTML, but not for XHTML', () => {
      const virtualNode = queryFixture('<H1 id="target">foo</H1>');
      delete virtualNode._cache.props;
      virtualNode._isXHTML = true;
      assert.isFalse(matches(virtualNode, 'h1'));
    });
  });

  describe('classes', () => {
    it('returns true if all classes match', () => {
      const virtualNode = queryFixture(
        '<span id="target" class="foo bar baz"></span>'
      );
      assert.isTrue(matches(virtualNode, '.foo.bar.baz'));
    });

    it('returns false if some classes do not match', () => {
      const virtualNode = queryFixture(
        '<span id="target" class="foo bar baz"></span>'
      );
      assert.isFalse(matches(virtualNode, '.foo.bar.bazz'));
    });

    it('returns false if any classes are missing', () => {
      const virtualNode = queryFixture(
        '<span id="target" class="foo bar"></span>'
      );
      assert.isFalse(matches(virtualNode, '.foo.bar.baz'));
    });
  });

  describe('attributes', () => {
    it('returns true if attribute exists', () => {
      const virtualNode = queryFixture(
        '<span id="target" foo="baz" bar="foo" baz="bar"></span>'
      );
      assert.isTrue(matches(virtualNode, '[foo]'));
    });

    it('returns true if attribute matches', () => {
      const virtualNode = queryFixture(
        '<span id="target" foo="baz" bar="foo" baz="bar"></span>'
      );
      assert.isTrue(matches(virtualNode, '[foo=baz]'));
    });

    it('returns true if all attributes match', () => {
      const virtualNode = queryFixture(
        '<span id="target" foo="baz" bar="foo" baz="bar"></span>'
      );
      assert.isTrue(matches(virtualNode, '[foo="baz"][bar="foo"][baz="bar"]'));
    });

    it('returns false if some attributes do not match', () => {
      const virtualNode = queryFixture(
        '<span id="target" foo="baz" bar="foo" baz="bar"></span>'
      );
      assert.isFalse(matches(virtualNode, '[foo="baz"][bar="foo"][baz="baz"]'));
    });

    it('returns false if any attributes are missing', () => {
      const virtualNode = queryFixture(
        '<span id="target" foo="baz" baz="bar"></span>'
      );
      assert.isFalse(matches(virtualNode, '[foo="baz"][bar="foo"][baz="bar"]'));
    });

    it('returns true if attribute starts with value', () => {
      const virtualNode = queryFixture(
        '<span id="target" foo="bazaphone" bar="foo" baz="bar"></span>'
      );
      assert.isTrue(matches(virtualNode, '[foo^="baz"]'));
    });

    it('returns true if attribute ends with value', () => {
      const virtualNode = queryFixture(
        '<span id="target" foo="bazaphone" bar="foo" baz="bar"></span>'
      );
      assert.isTrue(matches(virtualNode, '[foo$="hone"]'));
    });

    it('returns true if attribute contains value', () => {
      const virtualNode = queryFixture(
        '<span id="target" foo="bazaphone" bar="foo" baz="bar"></span>'
      );
      assert.isTrue(matches(virtualNode, '[foo*="baz"]'));
    });

    it('returns true if attribute has value', () => {
      const virtualNode = queryFixture(
        '<span id="target" foo="bar baz" bar="foo" baz="bar"></span>'
      );
      assert.isTrue(matches(virtualNode, '[foo~="baz"]'));
    });

    it('returns true if attribute matches having an empty value', () => {
      const virtualNode = queryFixture(
        '<span id="target" foo="" bar="foo" baz="bar"></span>'
      );
      assert.isTrue(matches(virtualNode, '[foo=""]'));
    });

    it('returns true if attribute matches not having value', () => {
      const virtualNode = queryFixture(
        '<span id="target" foo bar="foo" baz="bar"></span>'
      );
      assert.isTrue(matches(virtualNode, '[foo=""]'));
    });

    it('returns false if attribute should not have value', () => {
      const virtualNode = queryFixture(
        '<span id="target" foo="bar baz" bar="foo" baz="bar"></span>'
      );
      assert.isFalse(matches(virtualNode, '[foo=""]'));
    });

    it('should return true if attribute exists without value', () => {
      const virtualNode = queryFixture(
        '<span id="target" foo bar="foo" baz="bar"></span>'
      );
      assert.isTrue(matches(virtualNode, '[foo]'));
    });

    it('is case sensitive for attributes other than role', () => {
      const virtualNode = queryFixture('<span id="target" foo="BAZ"></span>');
      assert.isFalse(matches(virtualNode, '[foo=baz]'));
    });

    it('does not trim attributes other than role', () => {
      const virtualNode = queryFixture('<span id="target" foo=" baz "></span>');
      assert.isFalse(matches(virtualNode, '[foo=baz]'));
    });

    describe('type', () => {
      it('ignores case, like browsers do', () => {
        for (const type of ['SUBMIT', 'Submit', 'submit']) {
          const virtualNode = queryFixture(
            `<input id="target" type="${type}" />`
          );
          const { actualNode } = virtualNode;
          for (const selector of [
            '[type="submit"]',
            '[type="SUBMIT"]',
            '[type^="sub"]',
            '[type$="mit"]',
            '[type*="bmi"]',
            '[type~="submit"]'
          ]) {
            assert.isTrue(actualNode.matches(selector), selector);
            assert.isTrue(matches(virtualNode, selector), selector);
          }
          assert.isFalse(matches(virtualNode, 'input:not([type="submit"])'));
        }
      });

      it('does not trim', () => {
        const virtualNode = queryFixture(
          '<input id="target" type=" submit" />'
        );
        assert.isFalse(matches(virtualNode, '[type="submit"]'));
      });

      it('finds mixed-case values through the selector cache', () => {
        const virtualNode = queryFixture('<input id="target" type="SUBMIT" />');
        assert.deepEqual(
          axe.utils.querySelectorAll(axe._tree, 'input[type="submit"]'),
          [virtualNode]
        );
      });
    });

    describe('role', () => {
      it('matches a role value regardless of case', () => {
        const virtualNode = queryFixture(
          '<span id="target" role="IMG"></span>'
        );
        assert.isTrue(matches(virtualNode, '[role=img]'));
      });

      it('matches a mixed case role value', () => {
        const virtualNode = queryFixture(
          '<span id="target" role="Button"></span>'
        );
        assert.isTrue(matches(virtualNode, '[role="button"]'));
      });

      it('matches a role value with surrounding whitespace', () => {
        const virtualNode = queryFixture(
          '<span id="target" role=" img "></span>'
        );
        assert.isTrue(matches(virtualNode, '[role=img]'));
      });

      it('matches a role value with whitespace and different case', () => {
        const virtualNode = queryFixture(
          '<span id="target" role="  Dialog\t"></span>'
        );
        assert.isTrue(matches(virtualNode, '[role=dialog]'));
      });

      it('matches a role selector value regardless of case', () => {
        const virtualNode = queryFixture(
          '<span id="target" role="img"></span>'
        );
        assert.isTrue(matches(virtualNode, '[role=IMG]'));
      });

      it('does not match when the role is a later token', () => {
        const virtualNode = queryFixture(
          '<span id="target" role="button img"></span>'
        );
        assert.isFalse(matches(virtualNode, '[role=img]'));
      });

      it('matches when the role is the first of multiple tokens', () => {
        const virtualNode = queryFixture(
          '<span id="target" role="IMG button"></span>'
        );
        assert.isTrue(matches(virtualNode, '[role=img]'));
      });

      it('does not match a different role', () => {
        const virtualNode = queryFixture(
          '<span id="target" role="IMAGE"></span>'
        );
        assert.isFalse(matches(virtualNode, '[role=img]'));
      });

      it('does not match a native element with a redundant role in :not([role])', () => {
        const virtualNode = queryFixture(
          '<header id="target" role="BANNER"></header>'
        );
        assert.isFalse(matches(virtualNode, 'header:not([role])'));
      });

      it('matches a native element with a redundant role that differs in case through the role half of the selector', () => {
        const virtualNode = queryFixture(
          '<header id="target" role="BANNER"></header>'
        );
        assert.isTrue(
          matches(virtualNode, 'header:not([role]), [role=banner]')
        );
      });

      it('matches a role selector value with surrounding whitespace', () => {
        const virtualNode = queryFixture(
          '<span id="target" role="img"></span>'
        );
        assert.isTrue(matches(virtualNode, '[role=" img "]'));
      });

      it('ignores case and surrounding whitespace with other operators', () => {
        const virtualNode = queryFixture(
          '<span id="target" role=" Grid "></span>'
        );
        assert.isTrue(matches(virtualNode, '[role~=grid]'));
        assert.isTrue(matches(virtualNode, '[role~=GRID]'));
        assert.isTrue(matches(virtualNode, '[role^=gr]'));
        assert.isTrue(matches(virtualNode, '[role$=id]'));
        assert.isTrue(matches(virtualNode, '[role*=ri]'));
        assert.isFalse(matches(virtualNode, '[role~=treegrid]'));
        assert.isFalse(matches(virtualNode, '[role^=id]'));
      });

      it('keeps literal spaces in role substring selectors', () => {
        const virtualNode = queryFixture(
          '<div id="target" role="button link"></div>'
        );
        assert.isTrue(matches(virtualNode, '[role*=" "]'));
        assert.isTrue(matches(virtualNode, '[role*="N L"]'));
        assert.isFalse(matches(virtualNode, '[role*="  "]'));
        assert.isFalse(matches(virtualNode, '[role^=" button"]'));
        assert.isFalse(matches(virtualNode, '[role$="link "]'));
        assert.isFalse(matches(virtualNode, '[role*=""]'));
      });

      it('can match literal whitespace at either end of a role', () => {
        const virtualNode = queryFixture(
          '<div id="target" role=" Button "></div>'
        );
        assert.isTrue(matches(virtualNode, '[role^=" "]'));
        assert.isTrue(matches(virtualNode, '[role$=" "]'));
        assert.isTrue(matches(virtualNode, '[role*=" BUTTON "]'));
      });

      it('matches an empty role selector against a whitespace-only role', () => {
        assert.isTrue(
          matches(
            queryFixture('<span id="target" role=""></span>'),
            '[role=""]'
          )
        );
        assert.isTrue(
          matches(
            queryFixture('<span id="target" role="   "></span>'),
            '[role=""]'
          )
        );
        assert.isFalse(
          matches(
            queryFixture('<span id="target" role="img"></span>'),
            '[role=""]'
          )
        );
      });

      describe('parity with getExplicitRole', () => {
        const getExplicitRole = axe.commons.aria.getExplicitRole;
        const roleValues = [
          'img',
          'IMG',
          ' img ',
          '&#9;Img&#10;',
          'img button',
          'IMG BUTTON',
          'button img',
          'IMAGE',
          ' ',
          ''
        ];

        for (const roleValue of roleValues) {
          it(`agrees for role="${roleValue}"`, () => {
            const virtualNode = queryFixture(
              `<span id="target" role="${roleValue}"></span>`
            );
            assert.equal(
              matches(virtualNode, '[role=img]'),
              getExplicitRole(virtualNode) === 'img'
            );
          });
        }
      });
    });
  });

  describe('role attribute with fallback roles', () => {
    [
      ['button link', '[role=button]', true],
      ['foo Button', '[role=button]', true],
      ['BUTTON', '[role=button]', true],
      [' button ', '[role=button]', true],
      ['doc-foo link', '[role=link]', true],
      ['doc-noteref link', '[role=link]', false],
      ['doc-noteref link', '[role=doc-noteref]', true],
      ['graphics-document document', '[role="graphics-document"]', true],
      ['button link', '[role="button link"]', true],
      ['button link', '[role=link]', false],
      ['foo bar', '[role=foo]', false],
      ['button link', ':not([role=link])', true]
    ].forEach(([role, selector, expected]) => {
      it(`returns ${expected} for role="${role}" and ${selector}`, () => {
        const virtualNode = queryFixture(
          `<div id="target" role="${role}"></div>`
        );
        assert.equal(matches(virtualNode, selector), expected);
      });
    });

    it('does not apply to other attributes', () => {
      const virtualNode = queryFixture(
        '<div id="target" data-role="button link"></div>'
      );
      assert.isFalse(matches(virtualNode, '[data-role=button]'));
    });
  });

  describe('id', () => {
    it('returns true if id matches', () => {
      const virtualNode = queryFixture('<h1 id="target">foo</h1>');
      assert.isTrue(matches(virtualNode, '#target'));
    });

    it('returns true for id inside shadow DOM', () => {
      const virtualNode = queryFixture(
        '<div id="host"><template shadowrootmode="open"><h1 id="target">foo</h1></template></div>'
      );
      assert.isTrue(matches(virtualNode, '#target'));
    });

    it('returns false if the id does not match', () => {
      const virtualNode = queryFixture('<h1 id="target">foo</h1>');
      assert.isFalse(matches(virtualNode, '#notTarget'));
    });
  });

  describe('pseudos', () => {
    it('throws error if pseudo is not implemented', () => {
      const virtualNode = queryFixture('<h1 id="target">foo</h1>');
      assert.throws(() => {
        matches(virtualNode, 'h1:empty');
      });
      assert.throws(() => {
        matches(virtualNode, 'h1::before');
      });
    });

    describe(':not', () => {
      it('returns true if :not matches using tag', () => {
        const virtualNode = queryFixture('<h1 id="target">foo</h1>');
        assert.isTrue(matches(virtualNode, 'h1:not(span)'));
      });

      it('returns true if :not matches using class', () => {
        const virtualNode = queryFixture('<h1 id="target">foo</h1>');
        assert.isTrue(matches(virtualNode, 'h1:not(.foo)'));
      });

      it('returns true if :not matches using attribute', () => {
        const virtualNode = queryFixture('<h1 id="target">foo</h1>');
        assert.isTrue(matches(virtualNode, 'h1:not([class])'));
      });

      it('returns true if :not matches using id', () => {
        const virtualNode = queryFixture('<h1 id="target">foo</h1>');
        assert.isTrue(matches(virtualNode, 'h1:not(#foo)'));
      });

      it('returns true if :not matches none of the selectors', () => {
        const virtualNode = queryFixture('<h1 id="target">foo</h1>');
        assert.isTrue(matches(virtualNode, 'h1:not([role=heading], span)'));
      });

      it('returns false if :not matches element', () => {
        const virtualNode = queryFixture('<h1 id="target">foo</h1>');
        assert.isFalse(matches(virtualNode, 'h1:not([id])'));
      });

      it('returns false if :not matches one of the selectors', () => {
        const virtualNode = queryFixture('<h1 id="target">foo</h1>');
        assert.isFalse(matches(virtualNode, 'h1:not([role=heading], [id])'));
      });
    });

    describe(':is', () => {
      it('returns true if :is matches using tag', () => {
        const virtualNode = queryFixture('<h1 id="target">foo</h1>');
        assert.isTrue(matches(virtualNode, ':is(h1)'));
      });

      it('returns true if :is matches using class', () => {
        const virtualNode = queryFixture(
          '<h1 id="target" class="foo">foo</h1>'
        );
        assert.isTrue(matches(virtualNode, 'h1:is(.foo)'));
      });

      it('returns true if :is matches using attribute', () => {
        const virtualNode = queryFixture(
          '<h1 id="target" class="foo">foo</h1>'
        );
        assert.isTrue(matches(virtualNode, 'h1:is([class])'));
      });

      it('returns true if :is matches using id', () => {
        const virtualNode = queryFixture('<h1 id="target">foo</h1>');
        assert.isTrue(matches(virtualNode, 'h1:is(#target)'));
      });

      it('returns true if :is matches one of the selectors', () => {
        const virtualNode = queryFixture('<h1 id="target">foo</h1>');
        assert.isTrue(matches(virtualNode, ':is([role=heading], h1)'));
      });

      it('returns true if :is matches complex selector', () => {
        const virtualNode = queryFixture('<div><h1 id="target">foo</h1></div>');
        assert.isTrue(matches(virtualNode, 'h1:is(div > #target)'));
      });

      it('returns false if :is does not match element', () => {
        const virtualNode = queryFixture('<h1 id="target">foo</h1>');
        assert.isFalse(matches(virtualNode, 'h1:is([class])'));
      });

      it('returns false if :is matches none of the selectors', () => {
        const virtualNode = queryFixture('<h1 id="target">foo</h1>');
        assert.isFalse(
          matches(virtualNode, 'h1:is([class], span, #foo, .bar)')
        );
      });
    });
  });

  describe('complex', () => {
    it('returns true for complex selector', () => {
      const virtualNode = queryFixture(
        '<span id="target" class="foo bar baz"></span>'
      );
      assert.isTrue(matches(virtualNode, 'span.foo[id="target"]:not(div)'));
    });

    it('returns false if any part of the selector does not match', () => {
      const virtualNode = queryFixture(
        '<span id="target" class="foo bar baz"></span>'
      );
      assert.isFalse(matches(virtualNode, 'span.foo[id="target"]:not(span)'));
    });

    it('returns true if a comma-separated list of selectors match', () => {
      const virtualNode = queryFixture(
        '<span id="target" class="foo bar baz"></span>'
      );
      assert.isTrue(matches(virtualNode, 'div, p, span'));
    });
  });

  describe('combinator', () => {
    it('returns true if parent selector matches', () => {
      const virtualNode = queryFixture('<div><h1 id="target">foo</h1></div>');
      assert.isTrue(matches(virtualNode, 'div > h1'));
    });

    it('returns true if nested parent selector matches', () => {
      const virtualNode = queryFixture(
        '<main><div><h1 id="target">foo</h1></div><main>'
      );
      assert.isTrue(matches(virtualNode, 'main > div > h1'));
    });

    it('returns true if hierarchical selector matches', () => {
      const virtualNode = queryFixture('<div><h1 id="target">foo</h1></div>');
      assert.isTrue(matches(virtualNode, 'div h1'));
    });

    it('returns true if nested hierarchical selector matches', () => {
      const virtualNode = queryFixture(
        '<div><table><tr><td><h1 id="target">foo</h1></td></tr></table></div>'
      );
      assert.isTrue(matches(virtualNode, 'div tr h1'));
    });

    it('returns true if mixed parent and hierarchical selector matches', () => {
      const virtualNode = queryFixture(
        '<div><table><tr><td><h1 id="target">foo</h1></td></tr></table></div>'
      );
      assert.isTrue(matches(virtualNode, 'div tr > td h1'));
    });

    it('returns true if ancestor hierarchical matches when parent does not', () => {
      const virtualNode = queryFixture(
        '<div><span><span><p id="target"></p></span></span></div>'
      );
      assert.isTrue(matches(virtualNode, 'div > span p'));
    });

    it('returns true if great ancestor hierarchical matches when parent does not', () => {
      const virtualNode = queryFixture(
        '<div><span><span><span><span><span><p id="target"></p></span></span></span></span></span></div>'
      );
      assert.isTrue(matches(virtualNode, 'div > span p'));
    });

    it('returns true if multiple direct child selectors match after an ancestor selector', () => {
      const virtualNode = queryFixture(
        '<main><div><span><span><span><p id="target"></p></span></span></span></div></main>'
      );
      assert.isTrue(matches(virtualNode, 'main div > span > span p'));
    });

    it('returns true for id outside shadow DOM selecting shadow DOM', () => {
      const virtualNode = queryFixture(
        '<div id="host"><template shadowrootmode="open"><h1 id="target">foo</h1></template></div>'
      );
      assert.isTrue(matches(virtualNode, '#host h1'));
    });

    it('returns true for id outside shadow DOM selecting shadow DOM when a duplicate id exists inside shadow DOM', () => {
      const virtualNode = queryFixture(html`
        <main>
          <div id="host">
            <template shadowrootmode="open">
              <div id="host">
                <h1 id="target">foo</h1>
              </div>
            </template>
          </div>
        </main>
      `);
      assert.isTrue(matches(virtualNode, '#host h1'));
      assert.isTrue(matches(virtualNode, 'main > #host h1'));
      assert.isTrue(matches(virtualNode, 'main #host h1'));
    });

    it('returns true for id inside shadow DOM when crossing shadow DOM boundary', () => {
      const virtualNode = queryFixture(
        '<div id="host"><template shadowrootmode="open"><h1 id="target">foo</h1></template></div>'
      );
      assert.isTrue(matches(virtualNode, '#host #target'));
      assert.isTrue(matches(virtualNode, 'div #target'));
    });

    it('returns true for id inside shadow DOM when crossing shadow DOM boundary at any level', () => {
      const virtualNode = queryFixture(html`
        <div id="host">
          <template shadowrootmode="open">
            <div id="host2">
              <template shadowrootmode="open">
                <h1 id="target"></h1>
              </template>
            </div>
          </template>
        </div>
      `);
      assert.isTrue(matches(virtualNode, '#host #host2 h1'));
      assert.isTrue(matches(virtualNode, 'div #host2 h1'));
      assert.isTrue(matches(virtualNode, 'div div #target'));
    });

    it('returns true for id of light DOM element', () => {
      const virtualNode = queryFixture(
        '<div><template shadowrootmode="open"><slot></slot></template><h1 id="target">foo</h1></div>'
      );
      assert.isTrue(matches(virtualNode, 'div #target'));
    });

    it('returns true for light DOM element', () => {
      const virtualNode = queryFixture(
        '<div><template shadowrootmode="open"><slot></slot></template><h1 id="target">foo</h1></div>'
      );
      assert.isTrue(matches(virtualNode, 'div h1'));
    });

    it('returns false if parent selector does not match', () => {
      const virtualNode = queryFixture(
        '<section><div><h1 id="target">foo</h1></div></section>'
      );
      assert.isFalse(matches(virtualNode, 'p > h1'));
    });

    it('returns false if nested parent selector does not match', () => {
      const virtualNode = queryFixture(
        '<main><div><h1 id="target">foo</h1></div><main>'
      );
      assert.isFalse(matches(virtualNode, 'span > div > h1'));
    });

    it('returns false if hierarchical selector does not match', () => {
      const virtualNode = queryFixture('<div><h1 id="target">foo</h1></div>');
      assert.isFalse(matches(virtualNode, 'span h1'));
    });

    it('returns false if nested hierarchical selector does not match', () => {
      const virtualNode = queryFixture(
        '<div><table><tr><td><h1 id="target">foo</h1></td></tr></table></div>'
      );
      assert.isFalse(matches(virtualNode, 'div span h1'));
    });

    it('returns false if mixed parent and hierarchical selector does not match', () => {
      const virtualNode = queryFixture(
        '<div><table><tr><td><h1 id="target">foo</h1></td></tr></table></div>'
      );
      assert.isFalse(matches(virtualNode, 'div span > td h1'));
    });

    it('returns false if multiple direct children do not match', () => {
      const virtualNode = queryFixture(
        '<main><div><span><span><p id="target"></p></span></span></div></main>'
      );
      assert.isFalse(matches(virtualNode, 'main > div > span > p'));
    });

    it('throws error if combinator is not implemented', () => {
      const virtualNode = queryFixture('<div></div><h1 id="target">foo</h1>');
      assert.throws(() => {
        matches(virtualNode, 'div + h1');
      });
      assert.throws(() => {
        matches(virtualNode, 'div ~ h1');
      });
    });
  });

  describe('anchor', () => {
    it('returns true when selector matches descendant of anchor', () => {
      const virtualNode = queryFixture(
        '<section><div><span><h1 id="target">foo</h1></span></div></section>'
      );
      const anchor = axe.utils.getNodeFromTree(fixture.querySelector('div'));
      assert.isTrue(matches(virtualNode, 'span h1', anchor));
    });

    it('returns true when selector would match the anchor', () => {
      const virtualNode = queryFixture(
        '<section><div><span><h1 id="target">foo</h1></span></div></section>'
      );
      const anchor = axe.utils.getNodeFromTree(fixture.querySelector('div'));
      assert.isTrue(matches(virtualNode, 'div h1', anchor));
    });

    it('returns true when selector would match ancestor of anchor', () => {
      const virtualNode = queryFixture(
        '<section><div><span><h1 id="target">foo</h1></span></div></section>'
      );
      const anchor = axe.utils.getNodeFromTree(fixture.querySelector('div'));
      assert.isTrue(matches(virtualNode, 'section h1', anchor));
    });

    it('returns true for id selector in same shadow DOM', () => {
      const virtualNode = queryFixture(
        '<section><div><span><h1 id="target">foo</h1></span></div></section>'
      );
      const anchor = axe.utils.getNodeFromTree(
        fixture.querySelector('section')
      );
      assert.isTrue(matches(virtualNode, 'div #target', anchor));
    });

    it('returns true for id outside shadow DOM selecting shadow DOM', () => {
      const virtualNode = queryFixture(
        '<main><div id="host"><template shadowrootmode="open"><h1 id="target">foo</h1></template></div></main>'
      );
      const anchor = axe.utils.getNodeFromTree(fixture.querySelector('main'));
      assert.isTrue(matches(virtualNode, '#host h1', anchor));
    });

    it('returns true for id outside shadow DOM selecting shadow DOM when a duplicate id exists inside shadow DOM', () => {
      const virtualNode = queryFixture(html`
        <main>
          <div>
            <div id="host">
              <template shadowrootmode="open">
                <div id="host">
                  <h1 id="target">foo</h1>
                </div>
              </template>
            </div>
          </div>
        </main>
      `);
      const anchor = axe.utils.getNodeFromTree(fixture.querySelector('main'));
      assert.isTrue(matches(virtualNode, '#host h1', anchor));
      assert.isTrue(matches(virtualNode, 'div > #host h1', anchor));
      assert.isTrue(matches(virtualNode, 'div #host h1', anchor));
    });

    it('returns false for id selector in different shadow DOM', () => {
      const virtualNode = queryFixture(
        '<section><div><template shadowrootmode="open"><h1 id="target">foo</h1></template></div></section>'
      );
      const anchor = axe.utils.getNodeFromTree(
        fixture.querySelector('section')
      );
      assert.isFalse(matches(virtualNode, 'div #target', anchor));
    });

    it('returns false for id inside shadow DOM when crossing shadow DOM boundary', () => {
      const virtualNode = queryFixture(
        '<main><div id="host"><template shadowrootmode="open"><h1 id="target">foo</h1></template></div></main>'
      );
      const anchor = axe.utils.getNodeFromTree(fixture.querySelector('main'));
      assert.isFalse(matches(virtualNode, '#host #target', anchor));
      assert.isFalse(matches(virtualNode, 'div #target', anchor));
    });

    it('returns false for id inside shadow DOM when crossing shadow DOM boundary at any level', () => {
      const virtualNode = queryFixture(html`
        <main>
          <div id="host">
            <template shadowrootmode="open">
              <div id="host2">
                <template shadowrootmode="open">
                  <h1 id="target"></h1>
                </template>
              </div>
            </template>
          </div>
        </main>
      `);
      const anchor = axe.utils.getNodeFromTree(fixture.querySelector('main'));
      assert.isFalse(matches(virtualNode, '#host #host2 h1', anchor));
      assert.isFalse(matches(virtualNode, 'div #host2 h1', anchor));
      assert.isFalse(matches(virtualNode, 'div div #target', anchor));
    });

    it('returns true for id of light DOM element slotted into shadow DOM', () => {
      const virtualNode = queryFixture(
        '<main><div><template shadowrootmode="open"><slot></slot></template><h1 id="target">foo</h1></div></main>'
      );
      const anchor = axe.utils.getNodeFromTree(fixture.querySelector('main'));
      assert.isTrue(matches(virtualNode, '#target', anchor));
      assert.isTrue(matches(virtualNode, 'div #target', anchor));
    });

    it('returns false for id in shadow DOM using pseudo selector', () => {
      const virtualNode = queryFixture(
        '<section><div><template shadowrootmode="open"><h1 id="target">foo</h1></template></div></section>'
      );
      const anchor = axe.utils.getNodeFromTree(
        fixture.querySelector('section')
      );
      assert.isFalse(matches(virtualNode, 'div :is(#target)', anchor));
    });
  });

  describe('convertSelector', () => {
    it('should set type to attrExist for attribute selector', () => {
      const expression = convertSelector('[disabled]');
      assert.equal(expression[0][0].attributes[0].type, 'attrExist');
    });

    it('should set type to attrValue for attribute value selector', () => {
      const expression = convertSelector('[aria-pressed="true"]');
      assert.equal(expression[0][0].attributes[0].type, 'attrValue');
    });

    it('should set type to attrValue for empty attribute value selector', () => {
      const expression = convertSelector('[aria-pressed=""]');
      assert.equal(expression[0][0].attributes[0].type, 'attrValue');
    });
  });
});
