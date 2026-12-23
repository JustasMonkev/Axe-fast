describe('dom.isOffscreen', () => {
  const html = axe.testUtils.html;
  const { isOffscreen } = axe.commons.dom;
  const fixture = document.getElementById('fixture');
  const { queryFixture, fixtureSetup, flatTreeSetup } = axe.testUtils;

  afterEach(() => {
    document.body.style.direction = 'ltr';
  });

  after(() => {
    window.scrollTo(0, 0);
  });

  it('should be false for 0 height elements at the top of the viewport', () => {
    assert.isFalse(isOffscreen(document.body));
    assert.isFalse(isOffscreen(document.documentElement));

    const vNode = queryFixture('<div id="target"></div>');
    assert.isFalse(isOffscreen(vNode));
  });

  it('should detect elements positioned outside the left edge', () => {
    const vNode = queryFixture(
      '<div id="target" style="position: absolute; width: 50px; left: -51px;">Offscreen?</div>'
    );
    assert.isTrue(isOffscreen(vNode));
  });

  it('should detect elements positioned to but not beyond the left edge', () => {
    const vNode = queryFixture(
      '<div id="target" style="position: absolute; width: 50px; left: -50px;">Offscreen?</div>'
    );

    assert.isTrue(isOffscreen(vNode));
  });

  it('should not detect elements at the left edge with a zero width', () => {
    const vNode = queryFixture(
      '<div id="target" style="width: 0px; left: 0px;"></div>'
    );

    assert.isFalse(isOffscreen(vNode));
  });

  it('should detect elements positioned outside the top edge', () => {
    const vNode = queryFixture(
      '<div id="target" style="position: absolute; height: 50px; top: -50px;">Offscreen?</div>'
    );
    assert.isTrue(isOffscreen(vNode));
  });

  it('should never detect elements positioned outside the bottom edge', () => {
    const vNode = queryFixture(
      '<div id="target" style="position: absolute; height: 50px; bottom: -501px;">Offscreen?</div>'
    );

    assert.isFalse(isOffscreen(vNode));
  });

  it('should detect elements positioned that bleed inside the left edge', () => {
    const vNode = queryFixture(
      '<div id="target" style="position: absolute; width: 50px; left: -49px;">Offscreen?</div>'
    );

    assert.isFalse(isOffscreen(vNode));
  });

  it('should detect elements positioned outside the right edge', () => {
    const vNode = queryFixture(
      '<div id="target" style="position: absolute; width: 50px; right: -49px;">Offscreen?</div>'
    );

    assert.isFalse(isOffscreen(vNode));
  });

  it('should detect elements positioned outside the top edge', () => {
    const vNode = queryFixture(
      '<div id="target" style="position: absolute; height: 50px; top: -49px;">Offscreen?</div>'
    );

    assert.isFalse(isOffscreen(vNode));
  });

  it('should detect elements positioned outside the bottom edge', () => {
    const vNode = queryFixture(
      '<div id="target" style="position: absolute; height: 50px; bottom: -49px;">Offscreen?</div>'
    );

    assert.isFalse(isOffscreen(vNode));
  });

  it('should detect elements that are made off-screen by a parent', () => {
    const vNode = queryFixture(html`
      <div id="target" style="position: absolute; width: 50px; left: -51px;">
        <div id="target">Offscreen?</div>
      </div>
    `);

    assert.isTrue(isOffscreen(vNode));
  });

  it('should NOT detect elements positioned outside the right edge on LTR documents', () => {
    const vNode = queryFixture(
      '<div id="target" style="position: absolute; width: 50px; right: -51px;">Offscreen?</div>'
    );

    assert.isFalse(isOffscreen(vNode));
  });

  it('should detect elements positioned outside the right edge on RTL documents', () => {
    document.body.style.direction = 'rtl';
    const vNode = queryFixture(
      '<div id="target" style="position: absolute; width: 50px; right: -151px;">Offscreen?</div>'
    );
    assert.isTrue(isOffscreen(vNode));
  });

  it('should NOT detect elements positioned outside the left edge on RTL documents', () => {
    document.body.style.direction = 'rtl';
    const vNode = queryFixture(
      '<div id="target" style="position: absolute; width: 50px; left: -51px;">Offscreen?</div>'
    );

    assert.isFalse(isOffscreen(vNode));
  });

  it('should detect elements positioned outside the right edge on RTL documents', () => {
    document.body.style.direction = 'rtl';
    const vNode = queryFixture(
      '<div id="target" style="position: absolute; width: 50px; left: 100vw;">Offscreen?</div>'
    );

    assert.isTrue(isOffscreen(vNode));
  });

  it('should not detect elements positioned because of a scroll', () => {
    fixtureSetup(html`
      <div id="scrollable" style="max-height:20px;overflow:scroll">
        <div id="visible">goodbye</div>
        <div id="high" style="height:50px">high</div>
        <div id="scrollme">hello</div>
      </div>
    `);
    const viz = document.getElementById('visible');
    assert.isFalse(isOffscreen(viz));
    const scrollme = document.getElementById('scrollme');
    scrollme.scrollIntoView();
    assert.isFalse(isOffscreen(viz));
  });

  it('should return undefined if actual node is undefined', () => {
    assert.isUndefined(isOffscreen());
  });

  it('should detect on screen shadow nodes', () => {
    fixture.innerHTML = '<div></div>';
    const shadow = fixture.querySelector('div').attachShadow({ mode: 'open' });
    shadow.innerHTML = '<div id="target">Offscreen?</div>';
    flatTreeSetup(fixture);

    const el = shadow.querySelector('#target');
    assert.isFalse(isOffscreen(el));
  });

  it('should detect off screen shadow nodes', () => {
    fixture.innerHTML = '<div></div>';
    const shadow = fixture.querySelector('div').attachShadow({ mode: 'open' });
    shadow.innerHTML =
      '<div id="target" style="position: absolute; height: 50px; top: -51px;">Offscreen?</div>';
    flatTreeSetup(fixture);

    const el = shadow.querySelector('#target');
    assert.isTrue(isOffscreen(el));
  });

  describe('positioned: fixed', () => {
    it('should detect elements positioned outside the top edge', () => {
      const vNode = queryFixture(
        '<div id="target" style="position: fixed; height: 50px; top: -50px;">Offscreen?</div>'
      );

      assert.isTrue(isOffscreen(vNode));
    });

    it('should detect elements positioned outside the top edge when scrolled', () => {
      const vNode = queryFixture(html`
        <div style="height: 5000px">
          <div id="target" style="position: fixed; height: 50px; top: -50px;">
            Offscreen?
          </div>
        </div>
      `);

      assert.isTrue(isOffscreen(vNode));
      window.scrollTo(0, document.body.scrollHeight);
      assert.isTrue(isOffscreen(vNode));
    });

    it('should detect elements positioned outside the bottom edge', () => {
      const vNode = queryFixture(
        html`<div
          id="target"
          style="position: fixed; height: 50px; top: 100vh;"
        >
          Offscreen?
        </div>`
      );
      assert.isTrue(isOffscreen(vNode));
    });

    it('should consider elements in the viewport, but beyond the window size as on screen', () => {
      const vNode = queryFixture(html`
        <div>
          <p>Hello World</p>
          <div id="target" style="position: fixed; top: calc(100vh - 50px);">
            Offscreen?
          </div>
        </div>
      `);
      assert.isFalse(isOffscreen(vNode));
    });

    it('should detect elements positioned outside the right edge (LTR)', () => {
      const vNode = queryFixture(
        html`<div
          id="target"
          style="position: fixed; width: 50px; left: 100vw;"
        >
          Offscreen?
        </div>`
      );
      assert.isTrue(isOffscreen(vNode));
    });

    it('should detect elements positioned outside the right edge (RTL)', () => {
      document.body.style.direction = 'rtl';
      const vNode = queryFixture(
        html`<div
          id="target"
          style="position: fixed; width: 50px; left: 100vw;"
        >
          Offscreen?
        </div>`
      );
      assert.isTrue(isOffscreen(vNode));
    });

    it('should detect elements positioned outside the left edge (LTR)', () => {
      const vNode = queryFixture(
        html`<div
          id="target"
          style="position: fixed; width: 50px; left: -50px;"
        >
          Offscreen?
        </div>`
      );
      assert.isTrue(isOffscreen(vNode));
    });

    it('should detect elements positioned outside the left edge on RTL documents', () => {
      document.body.style.direction = 'rtl';
      const vNode = queryFixture(
        html`<div
          id="target"
          style="position: fixed; width: 50px; left: -50px;"
        >
          Offscreen?
        </div>`
      );
      assert.isTrue(isOffscreen(vNode));
    });

    it('should return false for a fixed position element that is not anchored to the viewport', () => {
      const vNode = queryFixture(html`
        <div style="transform: translateZ(0);">
          <div id="target" style="position: fixed; width: 50px; left: -50px;">
            Not offscreen
          </div>
        </div>
      `);
      assert.isFalse(isOffscreen(vNode));
    });
  });

  it('should use the current position after the page scrolls', () => {
    const vNode = queryFixture(
      '<div id="target">Text</div><div style="height: 5000px"></div>'
    );
    assert.isFalse(isOffscreen(vNode.parent));
    window.scrollTo(0, 2000);
    const result = isOffscreen(vNode);
    window.scrollTo(0, 0);
    assert.isFalse(result);
  });

  describe('inside a scroll region', () => {
    const scroll = (top, left) => {
      const region = fixture.querySelector('#region');
      region.scrollTop = top;
      region.scrollLeft = left;
    };

    it('should not detect absolute elements scrolled above the viewport', () => {
      const vNode = queryFixture(html`
        <div id="region" style="overflow: scroll; height: 200px">
          <div style="position: relative; height: 5000px">
            <div id="target" style="position: absolute; top: 0">Visible</div>
          </div>
        </div>
      `);
      scroll(4000, 0);
      assert.isFalse(isOffscreen(vNode));
    });

    it('should detect absolute elements positioned above the scroll area', () => {
      const vNode = queryFixture(html`
        <div
          id="region"
          style="overflow: scroll; height: 200px; position: relative"
        >
          <div style="height: 5000px"></div>
          <div id="target" style="position: absolute; top: -2000px">
            Offscreen?
          </div>
        </div>
      `);
      assert.isTrue(isOffscreen(vNode));
      scroll(4000, 0);
      assert.isTrue(isOffscreen(vNode));
    });

    it('should detect absolute elements the scroll region does not move', () => {
      const vNode = queryFixture(html`
        <div id="region" style="overflow: scroll; height: 200px">
          <div style="height: 5000px"></div>
          <div id="target" style="position: absolute; top: -50px; height: 50px">
            Offscreen?
          </div>
        </div>
      `);
      scroll(4000, 0);
      assert.isTrue(isOffscreen(vNode));
    });

    it('should not detect elements scrolled past the left edge', () => {
      const vNode = queryFixture(html`
        <div id="region" style="overflow: scroll; width: 200px">
          <div style="width: 5000px">
            <div id="target" style="width: 100px">Visible</div>
          </div>
        </div>
      `);
      scroll(0, 4000);
      assert.isFalse(isOffscreen(vNode));
    });

    it('should detect elements positioned left of the scroll area', () => {
      const vNode = queryFixture(html`
        <div
          id="region"
          style="overflow: scroll; width: 200px; position: relative"
        >
          <div style="width: 20000px">Text</div>
          <div id="target" style="position: absolute; left: -9999px">
            Offscreen?
          </div>
        </div>
      `);
      assert.isTrue(isOffscreen(vNode));
      scroll(0, 15000);
      assert.isTrue(isOffscreen(vNode));
    });

    it('should not detect elements scrolled past the right edge on RTL documents', () => {
      document.body.style.direction = 'rtl';
      const vNode = queryFixture(html`
        <div id="region" style="overflow: scroll; width: 200px">
          <div style="width: 5000px">
            <div id="target" style="width: 100px">Visible</div>
          </div>
        </div>
      `);
      scroll(0, -4000);
      assert.isFalse(isOffscreen(vNode));
    });

    it('should not detect elements past the left edge of an RTL scroll region', () => {
      const vNode = queryFixture(html`
        <div id="region" style="overflow: scroll; width: 200px" dir="rtl">
          <div style="width: 5000px">
            <div id="target" style="width: 100px; margin-right: 4000px">
              Visible
            </div>
          </div>
        </div>
      `);
      assert.isFalse(isOffscreen(vNode));
    });

    it('should not detect elements above a reversed column', () => {
      const vNode = queryFixture(html`
        <div
          style="overflow: auto; height: 200px; display: flex; flex-direction: column-reverse"
        >
          <div style="flex: none; height: 5000px"></div>
          <div id="target">Visible</div>
        </div>
      `);
      assert.isFalse(isOffscreen(vNode));
    });

    it('should not detect elements in nested scroll regions', () => {
      const vNode = queryFixture(html`
        <div id="region" style="overflow: scroll; height: 200px">
          <div style="overflow: auto; height: 100px">
            <div id="target">Visible</div>
            <div style="height: 200px"></div>
          </div>
          <div style="height: 5000px"></div>
        </div>
      `);
      scroll(4000, 0);
      assert.isFalse(isOffscreen(vNode));
    });

    it('should detect elements left of the viewport that the scroll region cannot move right', () => {
      const vNode = queryFixture(html`
        <div
          id="region"
          style="overflow-y: auto; height: 100px; width: 1000px; position: absolute; left: -300px"
        >
          <div id="target" style="width: 300px">Offscreen?</div>
          <div style="height: 5000px"></div>
        </div>
      `);
      assert.isTrue(isOffscreen(vNode));
      scroll(4000, 0);
      assert.isTrue(isOffscreen(vNode));
    });

    it('should detect elements in a scroll region that is offscreen', () => {
      const vNode = queryFixture(html`
        <div
          id="region"
          style="overflow: scroll; width: 200px; height: 100px; position: absolute; left: -9999px"
        >
          <div id="target">Offscreen?</div>
          <div style="height: 5000px"></div>
        </div>
      `);
      assert.isTrue(isOffscreen(vNode));
    });
  });

  describe('inside a position: fixed ancestor', () => {
    it('should not detect elements below the scrollport of a vertical scroller', () => {
      const vNode = queryFixture(html`
        <div style="position: fixed; inset: 0">
          <div style="height: 100px; overflow: auto">
            <div style="height: 200vh"></div>
            <div id="target">Offscreen?</div>
          </div>
        </div>
      `);
      assert.isFalse(isOffscreen(vNode));
    });

    it('should not detect elements right of the scrollport of a horizontal scroller', () => {
      const vNode = queryFixture(html`
        <div style="position: fixed; inset: 0">
          <div style="width: 100px; overflow-x: auto">
            <div style="width: 300vw; height: 20px; position: relative">
              <span id="target" style="position: absolute; left: 200vw">
                Offscreen?
              </span>
            </div>
          </div>
        </div>
      `);
      assert.isFalse(isOffscreen(vNode));
    });

    it('should not detect elements below the scrollport when the fixed ancestor scrolls', () => {
      const vNode = queryFixture(html`
        <div style="position: fixed; inset: 0; overflow: auto">
          <div style="height: 200vh"></div>
          <div id="target">Offscreen?</div>
        </div>
      `);
      assert.isFalse(isOffscreen(vNode));
    });

    it('should detect elements below the viewport without a scroller', () => {
      const vNode = queryFixture(html`
        <div style="position: fixed; inset: 0; overflow: hidden">
          <div style="height: 200vh"></div>
          <div id="target">Offscreen?</div>
        </div>
      `);
      assert.isTrue(isOffscreen(vNode));
    });

    it('should detect elements below a scroller that only scrolls horizontally', () => {
      const vNode = queryFixture(html`
        <div style="position: fixed; inset: 0">
          <div style="height: 100px; overflow-x: auto; overflow-y: hidden">
            <div style="width: 200vw; height: 200vh"></div>
            <div id="target">Offscreen?</div>
          </div>
        </div>
      `);
      assert.isTrue(isOffscreen(vNode));
    });

    it('should detect elements below the viewport in a scroller that only scrolls horizontally', () => {
      const vNode = queryFixture(html`
        <div style="position: fixed; top: 0; width: 400px">
          <div style="overflow-x: auto">
            <div style="width: 900px; height: 200vh"></div>
            <div id="target">Offscreen?</div>
          </div>
        </div>
      `);
      assert.isTrue(isOffscreen(vNode));
    });

    it('should detect absolute elements the scroller does not move', () => {
      const vNode = queryFixture(html`
        <div style="position: fixed; inset: 0">
          <div style="height: 100px; overflow: auto">
            <div style="height: 300vh"></div>
            <div id="target" style="position: absolute; top: 200vh">
              Offscreen?
            </div>
          </div>
        </div>
      `);
      assert.isTrue(isOffscreen(vNode));
    });

    it('should detect elements in a fixed scroll region that is offscreen', () => {
      const vNode = queryFixture(html`
        <div style="position: fixed; top: 100vh; height: 50px; overflow: auto">
          <div style="height: 200px"></div>
          <div id="target">Offscreen?</div>
        </div>
      `);
      assert.isTrue(isOffscreen(vNode));
    });

    it('should detect elements positioned outside the left edge in a fixed scroll region', () => {
      const vNode = queryFixture(html`
        <div style="position: fixed; inset: 0; overflow: auto">
          <div style="height: 200vh"></div>
          <div id="target" style="position: absolute; left: -9999px">
            Offscreen?
          </div>
        </div>
      `);
      assert.isTrue(isOffscreen(vNode));
    });

    it('should detect fixed elements below the viewport in a fixed scroll region', () => {
      const vNode = queryFixture(html`
        <div style="position: fixed; inset: 0; overflow: auto">
          <div style="height: 200vh"></div>
          <div id="target" style="position: fixed; top: 100vh">Offscreen?</div>
        </div>
      `);
      assert.isTrue(isOffscreen(vNode));
    });

    it('should detect fixed elements below the viewport that scroll themselves', () => {
      const vNode = queryFixture(html`
        <div
          id="target"
          style="position: fixed; top: 100vh; height: 20px; overflow: auto"
        >
          <div style="height: 200px"></div>
        </div>
      `);
      assert.isTrue(isOffscreen(vNode));
    });

    it('should detect shadow DOM elements below the viewport with no scroller in between', () => {
      fixtureSetup(html`
        <div style="position: fixed; inset: 0">
          <div style="height: 100vh"></div>
          <div id="host"></div>
        </div>
      `);
      const shadow = fixture
        .querySelector('#host')
        .attachShadow({ mode: 'open' });
      shadow.innerHTML = '<div id="target">Offscreen?</div>';
      flatTreeSetup(fixture);

      assert.isTrue(isOffscreen(shadow.querySelector('#target')));
    });
  });
});
