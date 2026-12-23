describe('text.subtreeText', () => {
  const fixtureSetup = axe.testUtils.fixtureSetup;
  const subtreeText = axe.commons.text.subtreeText;

  it('concatinated the accessible name for child elements', () => {
    fixtureSetup('<span>foo</span> <span>bar</span> <span>baz</span>');
    const fixture = axe.commons.dom.queryDom(axe._tree, '#fixture')[0];
    assert.equal(
      axe.commons.text.sanitize(subtreeText(fixture)),
      'foo bar baz'
    );
  });

  describe('CSS generated text', () => {
    const { queryFixture, html } = axe.testUtils;
    const button = (css, content = '') =>
      queryFixture(
        `<style>${css}</style><button id="target" data-label="Label">${content}</button>`
      );

    [
      [
        '::before and ::after',
        '#target::before { content: "Open " } #target::after { content: "settings" }',
        '',
        'Open settings'
      ],
      [
        'an attribute',
        '#target::before { content: attr(data-label) }',
        '',
        'Label'
      ],
      [
        'alternative text',
        '#target::before { content: "\\2715" / "Close" }',
        '',
        'Close'
      ],
      [
        'escaped quotes',
        '#target::before { content: "Say \\"hi\\"" }',
        '',
        'Say "hi"'
      ],
      [
        'strings next to an image or counter',
        '#target::before { content: url("a/b") counter(c) "Text" }',
        '',
        'Text'
      ],
      ['a single ideograph', '#target::before { content: "戻" }', '', '戻'],
      ...[
        ['two letters', 'OK'],
        ['two composed letters', '\u00e9\u00e8'],
        ['two decomposed letters', 'e\u0301e\u0300'],
        ['two letters with an accent on the last', 'oe\u0301'],
        ['two letters with several accents', 'e\u0323\u0302u\u0308\u0301'],
        ['two numbers in keycaps', '1\u20e32\u20e3'],
        ['a decomposed Hangul syllable', '\u110b\u1168'],
        ['a Hindi letter with vowel signs', '\u0939\u093e\u0901'],
        ['a Hindi conjunct', '\u0915\u094d\u0937'],
        ['a Thai letter with a vowel sign', '\u0e14\u0e39'],
        [
          'a Thai letter with a tone mark and a vowel sign',
          '\u0e17\u0e48\u0e35'
        ]
      ].map(([name, text]) => [
        name,
        `#target::before { content: "${text}" }`,
        '',
        text
      ]),
      [
        'a descendant',
        '#target span::before { content: "Nested" }',
        '<span></span>',
        'Nested'
      ],
      [
        'an icon font character with text',
        '#target::before { content: "\\e900  Close" }',
        '',
        ' Close'
      ]
    ].forEach(([name, css, content, expected]) => {
      it(`uses ${name} when there is no other text`, () => {
        assert.equal(subtreeText(button(css, content)).trim(), expected.trim());
      });
    });

    [
      ['icon font characters', '#target::before { content: "\\e900" }'],
      ['symbols', '#target::before { content: "\\2715" }'],
      ['a single letter', '#target::before { content: "U" }'],
      ['a single digit', '#target::before { content: "\\34" }'],
      [
        'single letters next to each other',
        '#target::before { content: "U" } #target::after { content: "M" }'
      ],
      ...[
        ['a composed accented letter', '\u00e9'],
        ['a decomposed accented letter', 'e\u0301'],
        ['a letter with several accents', 'x\u0323\u0302\u0301'],
        ['a decomposed Greek letter', '\u03b1\u0345'],
        ['a decomposed Arabic letter', '\u0627\u0653'],
        ['an Arabic letter with a vowel mark', '\u0628\u064e'],
        ['a Hebrew letter with points', '\u05e9\u05c1\u05bc'],
        ['a decomposed kana letter', '\u304b\u3099'],
        ['a Hindi letter with a nukta', '\u0915\u093c'],
        ['a Thai letter with a tone mark', '\u0e01\u0e48'],
        ['a number in a keycap', '1\ufe0f\u20e3'],
        ['an emoji with a skin tone', '\u{1f44d}\u{1f3fd}']
      ].map(([name, text]) => [name, `#target::before { content: "${text}" }`]),
      [
        'single accented letters next to each other',
        '#target::before { content: "e\\301" } #target::after { content: "e\\301" }'
      ],
      ['invisible characters', '#target::before { content: "\\200b\\ad" }'],
      ['counters', '#target::before { content: counters(c, "a") }'],
      ['empty alternative text', '#target::before { content: "Text" / "" }'],
      ['display: none', '#target::before { content: "Text"; display: none }'],
      [
        'visibility: hidden',
        '#target::before { content: "Text"; visibility: hidden }'
      ],
      [
        'content-visibility: hidden',
        '#target::before { content: "Text" } #target { content-visibility: hidden }'
      ],
      ...['block', 'inline-block', 'flex', 'list-item'].map(display => [
        `content-visibility: hidden on CSS text with display: ${display}`,
        `#target::before { content: "Text"; content-visibility: hidden; display: ${display} }`
      ]),
      [
        'content-visibility: hidden on CSS text in a flex container',
        '#target { display: flex } #target::before { content: "Text"; content-visibility: hidden }'
      ],
      [
        'hidden descendants',
        '#target i::before { content: "Text" }',
        '<i aria-hidden="true"></i>'
      ],
      [
        'replaced content',
        '#target::before { content: "Text" } #target { content: linear-gradient(red, blue) }'
      ],
      [
        'form controls',
        '#target input::before { content: "Text" }',
        '<input type="checkbox">'
      ],
      [
        'named images',
        '#target span::before { content: "Text" }',
        '<span role="img"></span>'
      ]
    ].forEach(([name, css, content]) => {
      it(`ignores ${name}`, () => {
        assert.equal(subtreeText(button(css, content)), '');
      });
    });

    ['inline', 'contents', 'table'].forEach(display => {
      it(`uses CSS text that content-visibility does not hide with display: ${display}`, () => {
        const style = `content-visibility: hidden; display: ${display}`;
        [
          [`#target::before { content: "Text"; ${style} }`, ''],
          [`#target i { ${style} } i::before { content: "Text" }`, '<i></i>']
        ].forEach(([css, content]) => {
          assert.equal(subtreeText(button(css, content)).trim(), 'Text', css);
        });
      });
    });

    it('is not used when the element has other text', () => {
      const vNode = button('#target::before { content: "New" }', 'Text');
      assert.equal(subtreeText(vNode), 'Text');
    });

    it('is not used when looking for real content', () => {
      const vNode = button('#target::before { content: "New" }');
      assert.equal(subtreeText(vNode, { subtreeDescendant: true }), '');
    });

    it('is used for labels, but not from the labelled control', () => {
      let vNode = queryFixture(html`
        <style>
          .text::before {
            content: 'Text';
          }
        </style>
        <label class="text"><input id="target" /></label>
      `);
      assert.equal(axe.commons.text.labelText(vNode), 'Text');

      vNode = queryFixture(html`
        <style>
          .text::before {
            content: 'Text';
          }
        </style>
        <label><button class="text" id="target"></button></label>
      `);
      assert.equal(
        subtreeText(vNode.parent, { inControlContext: true, startNode: vNode }),
        ''
      );
    });
  });

  it('returns `` when the element is not named from contents', () => {
    fixtureSetup('<main>foo bar baz</main>');
    const main = axe.commons.dom.queryDom(axe._tree, 'main')[0];
    assert.equal(subtreeText(main), '');
  });

  it('adds spacing around "block-like" elements', () => {
    fixtureSetup(
      `<div>foo</div>` +
        `<h1>bar</h1>` +
        `<p>baz</p>` +
        `<blockquote>fizz</blockquote>` +
        `<pre>buzz</pre>`
    );
    const fixture = axe.commons.dom.queryDom(axe._tree, '#fixture')[0];
    assert.equal(subtreeText(fixture), 'foo bar baz fizz buzz ');
  });

  it('does not add spacing around "inline-like" elements', () => {
    fixtureSetup(`<a>foo</a><b>bar</b><i>baz</i><s>fizz</s><u>buzz</u>`);
    const fixture = axe.commons.dom.queryDom(axe._tree, '#fixture')[0];
    assert.equal(subtreeText(fixture), 'foobarbazfizzbuzz');
  });

  it('adds spacing around phrasing elements displayed as blocks', () => {
    fixtureSetup(
      '<span style="display: block">foo</span>' +
        '<b style="display: list-item">bar</b>' +
        '<i style="display: table-cell">baz</i>'
    );
    const fixture = axe.commons.dom.queryDom(axe._tree, '#fixture')[0];
    assert.equal(subtreeText(fixture), 'foo bar baz ');
  });

  it('adds spacing around the items of a flex column', () => {
    fixtureSetup(
      '<button style="display: flex; flex-direction: column">' +
        '<span>Keyboard</span><span>Requires vision</span></button>'
    );
    const button = axe.commons.dom.queryDom(axe._tree, 'button')[0];
    assert.equal(subtreeText(button), 'Keyboard Requires vision ');
  });

  it('adds spacing around phrasing elements displayed inline-block', () => {
    fixtureSetup(
      '<span style="display: inline-block">foo</span>' +
        '<span style="display: inline-block">bar</span>'
    );
    const fixture = axe.commons.dom.queryDom(axe._tree, '#fixture')[0];
    assert.equal(subtreeText(fixture), 'foo bar ');
  });

  it('does not add spacing around phrasing elements displayed inline-flex', () => {
    fixtureSetup(
      '<span style="display: inline-flex">foo</span>' +
        '<span style="display: inline-flex">bar</span>'
    );
    const fixture = axe.commons.dom.queryDom(axe._tree, '#fixture')[0];
    assert.equal(subtreeText(fixture), 'foobar');
  });

  it('does not add spacing around non-phrasing elements displayed inline', () => {
    fixtureSetup(
      '<div style="display: inline">foo</div>' +
        '<div style="display: inline">bar</div>'
    );
    const fixture = axe.commons.dom.queryDom(axe._tree, '#fixture')[0];
    assert.equal(subtreeText(fixture), 'foobar');
  });

  it('adds spacing around br and hr elements', () => {
    fixtureSetup('foo<br>bar<hr>baz');
    const fixture = axe.commons.dom.queryDom(axe._tree, '#fixture')[0];
    assert.equal(
      axe.commons.text.sanitize(subtreeText(fixture)),
      'foo bar baz'
    );
  });

  it('does not add spacing around hidden br and hr elements', () => {
    fixtureSetup('foo<br hidden>bar<hr style="display: none">baz');
    const fixture = axe.commons.dom.queryDom(axe._tree, '#fixture')[0];
    assert.equal(subtreeText(fixture), 'foobarbaz');
  });

  it('adds spacing around br and hr elements in a hidden reference', () => {
    const vNode = axe.testUtils.queryFixture(
      '<div id="ref" hidden>foo<br>bar<hr>baz</div><button id="target" aria-labelledby="ref"></button>'
    );
    assert.equal(axe.commons.text.accessibleTextVirtual(vNode), 'foo bar baz');
  });

  it('returns `` for embedded content', () => {
    const fixture = fixtureSetup(
      `<video>foo</video>` +
        `<audio>foo</audio>` +
        `<canvas>foo</canvas>` +
        `<iframe>foo</iframe>` +
        `<svg>foo</svg>`
    );
    const children = fixture.children;
    assert.lengthOf(children, 5);
    children.forEach(embeddedContent => {
      assert.equal(subtreeText(embeddedContent), '');
    });
  });

  describe('name from author', () => {
    it('returns `` with default context', () => {
      fixtureSetup('<main>foo</main>');
      const div = axe.commons.dom.queryDom(axe._tree, 'main')[0];
      const context = {};
      assert.equal(subtreeText(div, context), '');
    });

    it('returns content with { inLabelledByContext: true }', () => {
      fixtureSetup('<main>foo</main>');
      const div = axe.commons.dom.queryDom(axe._tree, 'main')[0];
      const context = { inLabelledByContext: true };
      assert.equal(subtreeText(div, context), 'foo');
    });

    it('returns content with { subtreeDescendant: true }', () => {
      fixtureSetup('<main>foo</main>');
      const div = axe.commons.dom.queryDom(axe._tree, 'main')[0];
      const context = { subtreeDescendant: true };
      assert.equal(subtreeText(div, context), 'foo');
    });

    it('returns `` for roles that have a value, even with inLabelledByContext and subtreeDescendant', () => {
      fixtureSetup('<select><option>foo</option</select>');
      const div = axe.commons.dom.queryDom(axe._tree, 'select')[0];
      const context = { inLabelledByContext: true, subtreeDescendant: true };
      assert.equal(subtreeText(div, context), '');
    });
  });

  describe('context.processed', () => {
    beforeEach(() => {
      fixtureSetup('<h1>foo</h1>');
    });

    it('appends the element to context.processed to prevent duplication', () => {
      const h1 = axe.commons.dom.queryDom(axe._tree, 'h1')[0];
      const text = h1.children[0];
      const context = { processed: [] };
      subtreeText(h1, context);
      assert.deepEqual(context.processed, [h1, text]);
    });

    it('sets context.processed when it is undefined', () => {
      const h1 = axe.commons.dom.queryDom(axe._tree, 'h1')[0];
      const text = h1.children[0];
      const emptyContext = {};
      subtreeText(h1, emptyContext);
      assert.deepEqual(emptyContext.processed, [h1, text]);
    });

    it('returns `` when the element is in the `processed` array', () => {
      const h1 = axe.commons.dom.queryDom(axe._tree, 'h1')[0];
      const context = {
        processed: [h1]
      };
      assert.equal(subtreeText(h1, context), '');
    });
  });
});
