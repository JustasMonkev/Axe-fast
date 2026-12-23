describe('dom.visibility-methods', () => {
  const html = axe.testUtils.html;
  const { queryFixture, shadowCheckSetup } = axe.testUtils;
  const {
    nativelyHidden,
    displayHidden,
    visibilityHidden,
    contentVisibiltyHidden,
    ariaHidden,
    opacityHidden,
    scrollHidden,
    overflowHidden,
    clipHidden,
    areaHidden,
    detailsHidden,
    selectButtonHidden,
    selectButtonInert
  } = axe._thisWillBeDeletedDoNotUse.commons.dom;
  const contentVisibilitySupported = CSS.supports('content-visibility: hidden');

  describe('nativelyHidden', () => {
    const nativelyHiddenElements = ['style', 'script', 'noscript', 'template'];

    it('should return true for hidden elements', () => {
      nativelyHiddenElements.forEach(nodeName => {
        const vNode = new axe.VirtualNode(document.createElement(nodeName));
        assert.isTrue(nativelyHidden(vNode), (nodeName = ' is not hidden'));
      });
    });

    it('should return false for visible elements', () => {
      Object.keys(axe._audit.standards.htmlElms)
        .filter(nodeName => {
          return !nativelyHiddenElements.includes(nodeName);
        })
        .forEach(nodeName => {
          const vNode = new axe.VirtualNode(document.createElement(nodeName));
          assert.isFalse(nativelyHidden(vNode), `${nodeName} is not visible`);
        });
    });
  });

  describe('displayHidden', () => {
    it('should return true for element with "display:none`', () => {
      const vNode = queryFixture(
        '<div id="target" style="display: none;"></div>'
      );
      assert.isTrue(displayHidden(vNode));
    });

    it('should return false for element with "display:block`', () => {
      const vNode = queryFixture(
        '<div id="target" style="display: block;"></div>'
      );
      assert.isFalse(displayHidden(vNode));
    });

    it('should return false for element without display', () => {
      const vNode = queryFixture('<div id="target"></div>');
      assert.isFalse(displayHidden(vNode));
    });

    it('should return false for area element', () => {
      const vNode = queryFixture(html`
        <map name="test">
          <area id="target" href="#" />
        </map>
        <img usemap="#test" src="img.png" />
      `);
      assert.isFalse(displayHidden(vNode));
    });
  });

  describe('visibilityHidden', () => {
    it('should return true for element with "visibility:hidden`', () => {
      const vNode = queryFixture(
        '<div id="target" style="visibility: hidden;"></div>'
      );
      assert.isTrue(visibilityHidden(vNode));
    });

    it('should return true for element with "visibility:collapse`', () => {
      const vNode = queryFixture(
        '<div id="target" style="visibility: collapse;"></div>'
      );
      assert.isTrue(visibilityHidden(vNode));
    });

    it('should return false for element with "visibility:visible`', () => {
      const vNode = queryFixture(
        '<div id="target" style="visibility: visible;"></div>'
      );
      assert.isFalse(visibilityHidden(vNode));
    });

    it('should return false for element without visibility', () => {
      const vNode = queryFixture('<div id="target"></div>');
      assert.isFalse(visibilityHidden(vNode));
    });

    it('should return false for if passed "isAncestor:true`', () => {
      const vNode = queryFixture(
        '<div id="target" style="visibility: hidden;"></div>'
      );
      assert.isFalse(visibilityHidden(vNode, { isAncestor: true }));
    });
  });

  (contentVisibilitySupported ? describe : describe.skip)(
    'contentVisibiltyHidden',
    () => {
      it('should return true for element with "content-visibility:hidden` ancestor', () => {
        const vNode = queryFixture(
          '<div id="target" style="content-visibility: hidden;"></div>'
        );
        assert.isTrue(contentVisibiltyHidden(vNode, { isAncestor: true }));
      });

      it('should return false for element with "content-visibility: visible` ancestor', () => {
        const vNode = queryFixture(
          '<div id="target" style="content-visibility: visible;"></div>'
        );
        assert.isFalse(contentVisibiltyHidden(vNode, { isAncestor: true }));
      });

      it('should return false for element without content-visibility', () => {
        const vNode = queryFixture('<div id="target"></div>');
        assert.isFalse(contentVisibiltyHidden(vNode));
      });

      it('should return false for element with "content-visibility: hidden"', () => {
        const vNode = queryFixture(
          '<div id="target" style="content-visibility: hidden;"></div>'
        );
        assert.isFalse(contentVisibiltyHidden(vNode, { isAncestor: false }));
      });
    }
  );

  describe('ariaHidden', () => {
    it('should return true for element with "aria-hidden=true`', () => {
      const vNode = queryFixture('<div id="target" aria-hidden="true"></div>');
      assert.isTrue(ariaHidden(vNode));
    });

    it('should return false for element with "aria-hidden=false`', () => {
      const vNode = queryFixture('<div id="target" aria-hidden="false"></div>');
      assert.isFalse(ariaHidden(vNode));
    });

    it('should return false for element without aria-hidden', () => {
      const vNode = queryFixture('<div id="target"></div>');
      assert.isFalse(ariaHidden(vNode));
    });

    it('should return true for element with ElementInternals ariaHidden=true', () => {
      const vNode = queryFixture(
        html`<testutils-element
          id="target"
          with-aria-hidden="true"
        ></testutils-element>`
      );
      assert.isTrue(ariaHidden(vNode));
    });

    it('should return false for html and body of the top-level page', () => {
      for (const root of [document.documentElement, document.body]) {
        root.setAttribute('aria-hidden', 'true');
        try {
          assert.isFalse(ariaHidden(new axe.VirtualNode(root)), root.localName);
        } finally {
          root.removeAttribute('aria-hidden');
        }
      }
    });

    it('should return false for html and body without a DOM element', () => {
      for (const nodeName of ['html', 'body']) {
        const vNode = new axe.SerialVirtualNode({
          nodeName,
          attributes: { 'aria-hidden': 'true' }
        });
        assert.isFalse(ariaHidden(vNode), nodeName);
      }
    });

    it('should return true for html and body of a frame', () => {
      const iframe = document.createElement('iframe');
      document.querySelector('#fixture').appendChild(iframe);
      const { documentElement, body } = iframe.contentDocument;
      for (const root of [documentElement, body]) {
        root.setAttribute('aria-hidden', 'true');
        assert.isTrue(ariaHidden(new axe.VirtualNode(root)), root.localName);
      }
    });
  });

  describe('opacityHidden', () => {
    it('should return true for element with "opacity:0`', () => {
      const vNode = queryFixture('<div id="target" style="opacity: 0;"></div>');
      assert.isTrue(opacityHidden(vNode));
    });

    it('should return false for element with "opacity:0.1`', () => {
      const vNode = queryFixture(
        '<div id="target" style="opacity: 0.1;"></div>'
      );
      assert.isFalse(opacityHidden(vNode));
    });

    it('should return false for element without opacity', () => {
      const vNode = queryFixture('<div id="target"></div>');
      assert.isFalse(opacityHidden(vNode));
    });
  });

  describe('scrollHidden', () => {
    it('should return true for element with scroll and "width:0`', () => {
      const vNode = queryFixture(
        '<div id="target" style="overflow-x: scroll; width: 0">scroll hidden</div>'
      );
      assert.isTrue(scrollHidden(vNode));
    });

    it('should return true for element with scroll and "height:0`', () => {
      const vNode = queryFixture(
        '<div id="target" style="overflow-y: scroll; height: 0">scroll hidden</div>'
      );
      assert.isTrue(scrollHidden(vNode));
    });

    it('should return false for element with scroll and width > 0', () => {
      const vNode = queryFixture(
        '<div id="target" style="overflow-x: scroll;">scroll hidden</div>'
      );
      assert.isFalse(scrollHidden(vNode));
    });

    it('should return false for element with scroll and height > 0', () => {
      const vNode = queryFixture(
        '<div id="target" style="overflow-y: scroll;">scroll hidden</div>'
      );
      assert.isFalse(scrollHidden(vNode));
    });

    it('should return false for element without scroll', () => {
      const vNode = queryFixture('<div id="target">scroll hidden</div>');
      assert.isFalse(scrollHidden(vNode));
    });
  });

  describe('overflowHidden', () => {
    it('should return true for element with "overflow:hidden" and small width', () => {
      const vNode = queryFixture(
        '<div id="target" style="overflow: hidden; width: 1px;">Hello world</div>'
      );
      assert.isTrue(overflowHidden(vNode));
    });

    it('should return true for element with "overflow:hidden" and small height', () => {
      const vNode = queryFixture(
        '<div id="target" style="overflow: hidden; height: 1px;">Hello world</div>'
      );
      assert.isTrue(overflowHidden(vNode));
    });

    it('should return true for parent with "overflow: hidden" and element outside parent rect', () => {
      const vNode = queryFixture(html`
        <div style="overflow: hidden; width: 50px;">
          <div id="target" style="margin-left: 100px;">Hello world</div>
        </div>
      `);
      assert.isTrue(overflowHidden(vNode));
    });

    it('should return true for ancestor with "overflow: hidden" and element outside ancestor rect', () => {
      const vNode = queryFixture(html`
        <div style="overflow: hidden; width: 50px;">
          <div>
            <div>
              <div id="target" style="margin-left: 100px;">Hello world</div>
            </div>
          </div>
        </div>
      `);
      assert.isTrue(overflowHidden(vNode));
    });

    it('should return true for multiple ancestors with "overflow: hidden" and element outside one ancestor rect', () => {
      const vNode = queryFixture(html`
        <div style="overflow: hidden; width: 50px;">
          <div>
            <div style="overflow: hidden; width: 500px">
              <div id="target" style="margin-left: 100px;">Hello world</div>
            </div>
          </div>
        </div>
      `);
      assert.isTrue(overflowHidden(vNode));
    });

    it('should return true for element barely inside "overflow: hidden" parent using floating point', () => {
      const vNode = queryFixture(html`
        <div style="overflow: hidden; width: 50.5px;">
          <div id="target" style="margin-left: 50px;">Hello world</div>
        </div>
      `);
      assert.isTrue(overflowHidden(vNode));
    });

    it('should return false for element with "overflow:hidden" and width larger than 1px', () => {
      const vNode = queryFixture(
        '<div id="target" style="overflow: hidden; width: 2px;">Hello world</div>'
      );
      assert.isFalse(overflowHidden(vNode));
    });

    it('should return false for element with "overflow:hidden" and height larger than 1px', () => {
      const vNode = queryFixture(
        '<div id="target" style="overflow: hidden; height: 2px;">Hello world</div>'
      );
      assert.isFalse(overflowHidden(vNode));
    });

    it('should return false for element with just "overflow:hidden"', () => {
      const vNode = queryFixture(
        '<div id="target" style="overflow: hidden;">Hello world</div>'
      );
      assert.isFalse(overflowHidden(vNode));
    });

    it('should return false for element without "overflow:hidden"', () => {
      const vNode = queryFixture('<div id="target">Hello world</div>');
      assert.isFalse(overflowHidden(vNode));
    });

    it('should return false for multiple ancestors with "overflow: hidden" and element is inside all ancestor rects', () => {
      const vNode = queryFixture(html`
        <div style="overflow: hidden; width: 101px;">
          <div>
            <div style="overflow: hidden; width: 500px">
              <div id="target" style="margin-left: 100px;">Hello world</div>
            </div>
          </div>
        </div>
      `);
      assert.isFalse(overflowHidden(vNode));
    });

    it('should return false for ancestor with "overflow:hidden" and element with "position:fixed"', () => {
      const vNode = queryFixture(html`
        <div style="overflow: hidden; width: 50px;">
          <div id="target" style="margin-left: 100px; position: fixed">
            Hello world
          </div>
        </div>
      `);
      assert.isFalse(overflowHidden(vNode));
    });

    it('should return false for ancestor with "overflow:hidden; position:relative" and element with "position:fixed"', () => {
      const vNode = queryFixture(html`
        <div style="overflow: hidden; width: 50px; position: relative">
          <div id="target" style="margin-left: 100px; position: fixed">
            Hello world
          </div>
        </div>
      `);
      assert.isFalse(overflowHidden(vNode));
    });

    it('should return false for ancestor with "overflow:hidden" and element with "position:absolute"', () => {
      const vNode = queryFixture(html`
        <div style="overflow: hidden; width: 50px;">
          <div id="target" style="margin-left: 100px; position: absolute">
            Hello world
          </div>
        </div>
      `);
      assert.isFalse(overflowHidden(vNode));
    });

    it('should return true for ancestor with "overflow:hidden; position:relative" and element with "position:absolute"', () => {
      const vNode = queryFixture(html`
        <div style="overflow: hidden; width: 50px; position: relative">
          <div id="target" style="margin-left: 100px; position: absolute">
            Hello world
          </div>
        </div>
      `);
      assert.isTrue(overflowHidden(vNode));
    });

    it('should return true for ancestor with "overflow:hidden" and element with "position:absolute" if ancestor in-between uses "position:relative"', () => {
      const vNode = queryFixture(html`
        <div style="overflow: hidden; width: 50px;">
          <div style="position: relative">
            <div id="target" style="margin-left: 100px; position: absolute">
              Hello world
            </div>
          </div>
        </div>
      `);
      assert.isTrue(overflowHidden(vNode));
    });

    it('should return true for ancestor with "overflow:hidden" and element with "position:absolute" if ancestor in-between uses "position:sticky"', () => {
      const vNode = queryFixture(html`
        <div style="overflow: hidden; width: 50px;">
          <div style="position: sticky">
            <div id="target" style="margin-left: 100px; position: absolute">
              Hello world
            </div>
          </div>
        </div>
      `);
      assert.isTrue(overflowHidden(vNode));
    });

    it('should return false for ancestor with "overflow:hidden" and element with "position:absolute" if ancestor in-between uses "position:absolute"', () => {
      const vNode = queryFixture(html`
        <div style="overflow: hidden; width: 50px;">
          <div style="position: absolute">
            <div id="target" style="margin-left: 100px; position: absolute">
              Hello world
            </div>
          </div>
        </div>
      `);
      assert.isFalse(overflowHidden(vNode));
    });

    it('should return false for ancestor with "overflow:hidden" and element with "position:absolute" if ancestor in-between uses "position:fixed"', () => {
      const vNode = queryFixture(html`
        <div style="overflow: hidden; width: 50px;">
          <div style="position: fixed">
            <div id="target" style="margin-left: 100px; position: absolute">
              Hello world
            </div>
          </div>
        </div>
      `);
      assert.isFalse(overflowHidden(vNode));
    });

    it('should return false for ancestor with "overflow:hidden" and element with "position:absolute" if ancestor of overflow node uses position other than static', () => {
      const vNode = queryFixture(html`
        <div style="position: relative">
          <div style="overflow: hidden; width: 50px;">
            <div id="target" style="margin-left: 100px; position: absolute">
              Hello world
            </div>
          </div>
        </div>
      `);
      assert.isFalse(overflowHidden(vNode));
    });

    it('should return false for ancestor with "overflow:hidden" and ancestor in-between uses "position:absolute"', () => {
      const vNode = queryFixture(html`
        <div style="overflow: hidden;">
          <div style="position: absolute; top: 500px;">
            <div id="target">Hello world</div>
          </div>
        </div>
      `);
      assert.isFalse(overflowHidden(vNode));
    });

    it('should return true for ancestor with "overflow:hidden; position:relative" and ancestor in-between uses "position:absolute"', () => {
      const vNode = queryFixture(html`
        <div style="overflow: hidden; height: 50px; position: relative">
          <div style="position: absolute; top: 500px;">
            <div id="target">Hello world</div>
          </div>
        </div>
      `);
      assert.isTrue(overflowHidden(vNode));
    });

    it('should return true for ancestor with "overflow:hidden" and ancestor in-between uses "position:absolute" inside "position:relative"', () => {
      const vNode = queryFixture(html`
        <div style="overflow: hidden; height: 50px;">
          <div style="position: relative">
            <div style="position: absolute; top: 500px;">
              <div id="target">Hello world</div>
            </div>
          </div>
        </div>
      `);
      assert.isTrue(overflowHidden(vNode));
    });

    it('should return true for ancestor with "overflow:hidden" that contains absolute elements with a transform', () => {
      const vNode = queryFixture(html`
        <div style="overflow: hidden; height: 50px; transform: scale(1)">
          <div id="target" style="position: absolute; top: 500px;">
            Hello world
          </div>
        </div>
      `);
      assert.isTrue(overflowHidden(vNode));
    });

    it('should return false for ancestor with "overflow:hidden; position:relative" and ancestor in-between uses "position:fixed"', () => {
      const vNode = queryFixture(html`
        <div style="overflow: hidden; width: 50px; position: relative">
          <div style="position: fixed; left: 100px;">
            <div id="target">Hello world</div>
          </div>
        </div>
      `);
      assert.isFalse(overflowHidden(vNode));
    });

    it('should return false for element a scroll region in-between can scroll into view', () => {
      const vNode = queryFixture(html`
        <div style="overflow: hidden; height: 100px;">
          <div style="overflow: auto; height: 100px;">
            <div id="target" style="margin-top: 200px;">Hello world</div>
          </div>
        </div>
      `);
      assert.isFalse(overflowHidden(vNode));
    });

    it('should return false for element in nested scroll regions', () => {
      const vNode = queryFixture(html`
        <div style="overflow: hidden; height: 100px;">
          <div style="overflow: auto; height: 100px;">
            <div style="overflow: auto; height: 50px; margin-top: 200px">
              <div id="target" style="margin-top: 200px;">Hello world</div>
            </div>
          </div>
        </div>
      `);
      assert.isFalse(overflowHidden(vNode));
    });

    it('should return true for element in a scroll region that is hidden by the ancestor', () => {
      const vNode = queryFixture(html`
        <div style="overflow: hidden; height: 100px;">
          <div style="overflow: auto; height: 100px; margin-top: 200px;">
            <div style="height: 200px"></div>
            <div id="target">Hello world</div>
          </div>
        </div>
      `);
      assert.isTrue(overflowHidden(vNode));
    });

    it('should return true for element below a scroll region that only scrolls horizontally', () => {
      const vNode = queryFixture(html`
        <div style="overflow: hidden; height: 100px;">
          <div style="overflow-x: auto; overflow-y: hidden; height: 100px;">
            <div style="width: 5000px; height: 200px"></div>
            <div id="target">Hello world</div>
          </div>
        </div>
      `);
      assert.isTrue(overflowHidden(vNode));
    });

    it('should return true for element right of the ancestor in a scroll region that only scrolls vertically', () => {
      const vNode = queryFixture(html`
        <div style="overflow: hidden; height: 100px; width: 100px">
          <div style="overflow: auto; height: 100px; width: 500px">
            <div style="height: 200px"></div>
            <div id="target" style="margin-left: 300px;">Hello world</div>
          </div>
        </div>
      `);
      assert.isTrue(overflowHidden(vNode));
    });

    it('should return true for element positioned above the scroll area', () => {
      const vNode = queryFixture(html`
        <div style="overflow: hidden; height: 100px;">
          <div style="overflow: auto; height: 100px; position: relative">
            <div style="height: 500px"></div>
            <div id="target" style="position: absolute; top: -300px;">
              Hello world
            </div>
          </div>
        </div>
      `);
      assert.isTrue(overflowHidden(vNode));
    });

    it('should return true for absolute element the scroll region does not move', () => {
      const vNode = queryFixture(html`
        <div style="overflow: hidden; height: 100px; position: relative">
          <div style="overflow: auto; height: 100px;">
            <div style="height: 500px"></div>
            <div id="target" style="position: absolute; top: 200px;">
              Hello world
            </div>
          </div>
        </div>
      `);
      assert.isTrue(overflowHidden(vNode));
    });

    it('should return true for element in a scroll region that only touches the border of the ancestor', () => {
      const vNode = queryFixture(html`
        <div
          style="overflow: hidden; height: 40px; border-bottom: 1px solid #000"
        >
          <div style="height: 40px"></div>
          <div style="overflow: auto; height: 100px;">
            <div style="height: 200px"></div>
            <div id="target">Hello world</div>
          </div>
        </div>
      `);
      assert.isTrue(overflowHidden(vNode));
    });

    it('should return true for element that a partly hidden scroll region cannot scroll far enough', () => {
      const vNode = queryFixture(html`
        <div style="overflow: hidden; height: 100px;">
          <div style="overflow: auto; height: 600px;">
            <div style="height: 110px"></div>
            <div id="reachable" style="height: 40px">Hello world</div>
            <div style="height: 400px"></div>
            <div id="target" style="height: 90px">Hello world</div>
          </div>
        </div>
      `);
      const reachable = axe.utils.getNodeFromTree(
        document.querySelector('#reachable')
      );
      assert.isTrue(overflowHidden(vNode));
      assert.isFalse(overflowHidden(reachable));
    });

    it('should return false for element that was scrolled out of view', () => {
      const vNode = queryFixture(html`
        <div style="overflow: hidden; height: 100px;">
          <div id="region" style="overflow: auto; height: 100px;">
            <div id="target">Hello world</div>
            <div style="height: 1000px"></div>
          </div>
        </div>
      `);
      document.querySelector('#region').scrollTop = 900;
      assert.isFalse(overflowHidden(vNode));
    });

    it('should return false for element in a scaled scroll region', () => {
      for (const style of ['zoom: 2', 'transform: scale(2)']) {
        const vNode = queryFixture(html`
          <div style="overflow: hidden; height: 200px;">
            <div
              style="overflow: auto; height: 100px; transform-origin: 0 0; ${style}"
            >
              <div style="height: 1000px"></div>
              <div id="target">Hello world</div>
            </div>
          </div>
        `);
        assert.isFalse(overflowHidden(vNode), style);
      }
    });

    it('should return false for element in a scroll region that starts at its right or bottom', () => {
      for (const style of [
        'direction: rtl',
        'flex-direction: row-reverse',
        'flex-direction: column-reverse',
        'writing-mode: vertical-rl; display: block',
        'writing-mode: vertical-lr; direction: rtl'
      ]) {
        const vNode = queryFixture(html`
          <div
            style="overflow: hidden; height: 100px; width: 100px; margin: 50px 500px;"
          >
            <div
              style="overflow: auto; height: 100px; width: 100px; display: flex; ${style}"
            >
              <div style="flex: none; width: 500px; height: 500px"></div>
              <div id="target" style="flex: none; width: 50px; height: 50px">
                Hello
              </div>
            </div>
          </div>
        `);
        assert.isFalse(overflowHidden(vNode), style);
      }
    });

    it('should return true for element outside an ancestor that is itself inside the scroll region', () => {
      const vNode = queryFixture(html`
        <div style="overflow: auto; height: 100px">
          <div style="overflow: hidden; height: 100px">
            <div id="target" style="margin-top: 200px;">Hello world</div>
          </div>
          <div style="height: 200px"></div>
        </div>
      `);
      assert.isTrue(overflowHidden(vNode));
    });
  });

  describe('clipHidden', () => {
    it('should return true for element with clip-path and inset >= 50%', () => {
      const vNode = queryFixture(
        '<div id="target" style="clip-path: inset(50%);">Hello world</div>'
      );
      assert.isTrue(clipHidden(vNode));
    });

    it('should return false for element with clip-path and inset < 50%', () => {
      const vNode = queryFixture(
        '<div id="target" style="clip-path: inset(49%);">Hello world</div>'
      );
      assert.isFalse(clipHidden(vNode));
    });

    it('should return true for element with clip-path and circle=0', () => {
      const vNode = queryFixture(
        '<div id="target" style="clip-path: circle(0);">Hello world</div>'
      );
      assert.isTrue(clipHidden(vNode));
    });

    it('should return false for element with clip-path and circle > 0', () => {
      const vNode = queryFixture(
        '<div id="target" style="clip-path: circle(1%);">Hello world</div>'
      );
      assert.isFalse(clipHidden(vNode));
    });

    it('should return true for element with clip and "position:absolute`', () => {
      const vNode = queryFixture(
        '<div id="target" style="clip: rect(1px 1px 1px 1px); position: absolute">Hello world</div>'
      );
      assert.isTrue(clipHidden(vNode));
    });

    it('should return true for element with clip and "position:fixed"', () => {
      const vNode = queryFixture(
        '<div id="target" style="clip: rect(1px 1px 1px 1px); position: fixed">Hello world</div>'
      );
      assert.isTrue(clipHidden(vNode));
    });

    it('should return true for element with clip using commas', () => {
      const vNode = queryFixture(
        '<div id="target" style="clip: rect(1px, 1px, 1px, 1px); position: absolute">Hello world</div>'
      );
      assert.isTrue(clipHidden(vNode));
    });

    it('should return true for poorly hidden clip rects', () => {
      const vNode = queryFixture(
        '<div id="target" style="clip: rect(5px 1px 1px 5px); position: absolute">Hello world</div>'
      );
      assert.isTrue(clipHidden(vNode));
    });

    it('should return false for element with clip and "position:relative"', () => {
      const vNode = queryFixture(
        '<div id="target" style="clip: rect(1px 1px 1px 1px); position: relative">Hello world</div>'
      );
      assert.isFalse(clipHidden(vNode));
    });

    it('should return false for element with clip and without position', () => {
      const vNode = queryFixture(
        '<div id="target" style="clip: rect(1px 1px 1px 1px);">Hello world</div>'
      );
      assert.isFalse(clipHidden(vNode));
    });

    it('should return false for element without clip or clip-path', () => {
      const vNode = queryFixture('<div id="target">Hello world</div>');
      assert.isFalse(clipHidden(vNode));
    });

    it('should return false for element with visible clip', () => {
      const vNode = queryFixture(
        '<div id="target" style="clip: rect(5px 6px 7px 8px); position: relative">Hello world</div>'
      );
      assert.isFalse(clipHidden(vNode));
    });
  });

  describe('areaHidden', () => {
    it('should return true for element without map parent', () => {
      const vNode = queryFixture('<area id="target" />');
      assert.isTrue(areaHidden(vNode));
    });

    it('should return true for map without a name', () => {
      const vNode = queryFixture('<map><area id="target" /></map>');
      assert.isTrue(areaHidden(vNode));
    });

    it('should return true if map is in shadowDOM', () => {
      const vNode = shadowCheckSetup(
        '<map name="foo"><div id="shadow"></div></map>',
        '<area id="target" />'
      )[2];
      assert.isTrue(areaHidden(vNode));
    });

    it('should return true if img does not use map', () => {
      const vNode = queryFixture('<map name="foo"><area id="target" /></map>');
      assert.isTrue(areaHidden(vNode));
    });

    it('should return true if img uses map but is hidden', () => {
      const vNode = queryFixture(
        '<map name="foo"><area id="target" /></map><img usemap="#foo" />'
      );
      assert.isTrue(
        areaHidden(vNode, () => {
          return false;
        })
      );
    });

    it('should return false if img uses map and is visible', () => {
      const vNode = queryFixture(
        '<map name="foo"><area id="target" /></map><img usemap="#foo" />'
      );
      assert.isFalse(
        areaHidden(vNode, () => {
          return true;
        })
      );
    });
  });

  describe('detailsHidden', () => {
    it('should return true for closed details parent', () => {
      const vNode = queryFixture(html`
        <details>
          <summary>Hello World</summary>
          <p id="target">Hidden</p>
        </details>
      `);

      assert.isTrue(detailsHidden(vNode));
    });

    it('should return false for closed details', () => {
      const vNode = queryFixture(html`
        <details id="target">
          <summary>Hello World</summary>
          <p>Hidden</p>
        </details>
      `);

      assert.isFalse(detailsHidden(vNode, { isAncestor: false }));
    });

    it('should return false for summary in closed details', () => {
      const vNode = queryFixture(html`
        <details>
          <summary id="target">Hello World</summary>
          <p>Hidden</p>
        </details>
      `);

      assert.isFalse(detailsHidden(vNode, { isAncestor: false }));
    });

    it('should return false for summary in open details', () => {
      const vNode = queryFixture(html`
        <details open>
          <summary id="target">Hello World</summary>
          <p>Hidden</p>
        </details>
      `);

      assert.isFalse(detailsHidden(vNode, { isAncestor: false }));
    });

    it('should return false for open details parent', () => {
      const vNode = queryFixture(html`
        <details open>
          <summary>Hello World</summary>
          <p id="target">Hidden</p>
        </details>
      `);

      assert.isFalse(detailsHidden(vNode));
    });

    it('should return true for not first summary in closed details', () => {
      const vNode = queryFixture(html`
        <details>
          <summary>Hello World</summary>
          <summary id="target">Not a summary</summary>
          <p>Hidden</p>
        </details>
      `);

      assert.isTrue(detailsHidden(vNode));
    });

    it('should return false for element not in details', () => {
      const vNode = queryFixture(html`
        <div>
          <div id="target">Hello World</div>
        </div>
      `);

      assert.isFalse(detailsHidden(vNode));
    });
  });

  describe('selectButtonHidden and selectButtonInert', () => {
    let select;
    let button;
    let appearanceStub;

    beforeEach(() => {
      select = document.createElement('select');
      button = document.createElement('button');
      button.id = 'target';
      select.appendChild(button);
      appearanceStub = undefined;
    });

    afterEach(() => {
      appearanceStub?.restore();
    });

    function setup(appearance) {
      const vNode = queryFixture(select);
      const selectVNode = axe.utils.getNodeFromTree(select);
      appearanceStub = sinon.stub(selectVNode, 'getComputedStylePropertyValue');
      appearanceStub.withArgs('appearance').returns(appearance);
      return vNode;
    }

    it('should be neither for a button outside a select', () => {
      const vNode = queryFixture('<button id="target"></button>');
      assert.isFalse(selectButtonHidden(vNode));
      assert.isFalse(selectButtonInert(vNode));
    });

    it('should be neither for a button without a virtual parent', () => {
      const vNode = new axe.VirtualNode(button);
      assert.isFalse(selectButtonHidden(vNode));
      assert.isFalse(selectButtonInert(vNode));
    });

    it('should be neither for the select itself', () => {
      select.id = 'target';
      button.removeAttribute('id');
      const vNode = setup('auto');
      assert.isFalse(selectButtonHidden(vNode));
      assert.isFalse(selectButtonInert(vNode));
    });

    it('should be neither for a non-button child of a select', () => {
      button.removeAttribute('id');
      const span = document.createElement('span');
      span.id = 'target';
      select.appendChild(span);
      const vNode = setup('auto');
      assert.isFalse(selectButtonHidden(vNode));
      assert.isFalse(selectButtonInert(vNode));
    });

    ['auto', 'none', ''].forEach(appearance => {
      it(`should be hidden for a button in a select with appearance "${appearance}"`, () => {
        const vNode = setup(appearance);
        assert.isTrue(selectButtonHidden(vNode));
        assert.isFalse(selectButtonInert(vNode));
      });
    });

    it('should be hidden for a later button in a native select', () => {
      select.insertBefore(document.createElement('button'), button);
      const vNode = setup('auto');
      assert.isTrue(selectButtonHidden(vNode));
      assert.isFalse(selectButtonInert(vNode));
    });

    it('should be hidden for a wrapped button in a native select', () => {
      const span = document.createElement('span');
      span.appendChild(button);
      select.appendChild(span);
      const vNode = setup('auto');
      assert.isTrue(selectButtonHidden(vNode));
      assert.isFalse(selectButtonInert(vNode));
    });

    it('should be inert, not hidden, for the first direct button in a base-select', () => {
      const vNode = setup('base-select');
      assert.isFalse(selectButtonHidden(vNode));
      assert.isTrue(selectButtonInert(vNode));
    });

    it('should be neither for a later direct button in a base-select', () => {
      select.insertBefore(document.createElement('button'), button);
      const vNode = setup('base-select');
      assert.isFalse(selectButtonHidden(vNode));
      assert.isFalse(selectButtonInert(vNode));
    });

    it('should be neither for a wrapped button in a base-select', () => {
      const span = document.createElement('span');
      span.appendChild(button);
      select.appendChild(span);
      const vNode = setup('base-select');
      assert.isFalse(selectButtonHidden(vNode));
      assert.isFalse(selectButtonInert(vNode));
    });

    it('should be inert, not hidden, for the first direct button after text and another element', () => {
      select.insertBefore(document.createTextNode('Select a value'), button);
      select.insertBefore(document.createElement('option'), button);
      const vNode = setup('base-select');
      assert.isFalse(selectButtonHidden(vNode));
      assert.isTrue(selectButtonInert(vNode));
    });

    it('should be inert, not hidden, for the first direct button after a wrapped button', () => {
      const span = document.createElement('span');
      span.appendChild(document.createElement('button'));
      select.insertBefore(span, button);
      const vNode = setup('base-select');
      assert.isFalse(selectButtonHidden(vNode));
      assert.isTrue(selectButtonInert(vNode));
    });
  });
});
