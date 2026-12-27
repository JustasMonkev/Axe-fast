describe('get-target-rects', () => {
  const html = axe.testUtils.html;
  const getTargetRects = axe.commons.dom.getTargetRects;
  const { queryFixture } = axe.testUtils;
  const fixture = document.getElementById('fixture');

  it('returns the bounding rect when unobscured', () => {
    const vNode = queryFixture('<button id="target">x</button>');
    const rects = getTargetRects(vNode);
    assert.deepEqual(rects, [vNode.actualNode.getBoundingClientRect()]);
  });

  it('returns subset rect when obscured', () => {
    const vNode = queryFixture(html`
      <button
        id="target"
        style="width: 30px; height: 40px; position: absolute; left: 10px; top: 5px"
      >
        x
      </button>
      <div
        style="position: absolute; left: 30px; top: 0; width: 50px; height: 50px;"
      ></div>
    `);
    const rects = getTargetRects(vNode);
    assert.deepEqual(rects, [new DOMRect(10, 5, 20, 40)]);
  });

  it('ignores elements with "pointer-events: none"', () => {
    const vNode = queryFixture(html`
      <button
        id="target"
        style="width: 30px; height: 40px; position: absolute; left: 10px; top: 5px"
      >
        x
      </button>
      <div
        style="position: absolute; left: 30px; top: 0; width: 50px; height: 50px; pointer-events: none"
      ></div>
    `);
    const rects = getTargetRects(vNode);
    assert.deepEqual(rects, [vNode.actualNode.getBoundingClientRect()]);
  });

  it("ignores elements that don't overlap the target", () => {
    const vNode = queryFixture(html`
      <button
        id="target"
        style="width: 30px; height: 40px; position: absolute; left: 10px; top: 5px"
      >
        x
      </button>
      <div
        style="position: absolute; left: 60px; top: 0; width: 50px; height: 50px;"
      ></div>
    `);
    const rects = getTargetRects(vNode);
    assert.deepEqual(rects, [vNode.actualNode.getBoundingClientRect()]);
  });

  it('ignores non-tabbable descendants of the target', () => {
    const vNode = queryFixture(html`
      <button
        id="target"
        style="width: 30px; height: 40px; position: absolute; left: 10px; top: 5px"
      >
        <div
          style="position: absolute; left: 5px; top: 5px; width: 50px; height: 50px;"
        ></div>
      </button>
    `);
    const rects = getTargetRects(vNode);
    assert.deepEqual(rects, [vNode.actualNode.getBoundingClientRect()]);
  });

  it('returns each unobscured area', () => {
    const vNode = queryFixture(html`
      <button
        id="target"
        style="width: 30px; height: 40px; position: absolute; left: 10px; top: 5px"
      >
        x
      </button>
      <div
        style="position: absolute; left: 30px; top: 0; width: 50px; height: 50px;"
      ></div>
      <div
        style="position: absolute; left: 0px; top: 20px; width: 50px; height: 10px"
      ></div>
    `);
    const rects = getTargetRects(vNode);
    assert.deepEqual(rects, [
      new DOMRect(10, 5, 20, 15),
      new DOMRect(10, 30, 20, 15)
    ]);
  });

  it('returns empty if target is fully obscured', () => {
    const vNode = queryFixture(html`
      <button
        id="target"
        style="width: 30px; height: 40px; position: absolute; left: 10px; top: 5px"
      >
        x
      </button>
      <div
        style="position: absolute; left: 0; top: 0; width: 50px; height: 50px;"
      ></div>
    `);
    const rects = getTargetRects(vNode);
    assert.lengthOf(rects, 0);
  });

  it('returns subset rect of the target with tabbable descendant', () => {
    const vNode = queryFixture(html`
      <button
        id="target"
        style="width: 30px; height: 40px; position: absolute; left: 10px; top: 5px"
      >
        <div
          tabindex="0"
          style="position: absolute; left: 5px; top: 5px; width: 50px; height: 50px;"
        ></div>
      </button>
    `);
    const rects = getTargetRects(vNode);
    assert.deepEqual(rects, [
      new DOMRect(10, 5, 30, 7),
      new DOMRect(10, 5, 7, 40)
    ]);
  });

  it('ignores non-tabbable descendants of the target that are in shadow dom', () => {
    fixture.innerHTML =
      '<button id="target" style="width: 30px; height: 40px; position: absolute; left: 10px; top: 5px"><span id="shadow"></span></button>';
    const target = fixture.querySelector('#target');
    const shadow = fixture
      .querySelector('#shadow')
      .attachShadow({ mode: 'open' });
    shadow.innerHTML =
      '<div style="position: absolute; left: 5px; top: 5px; width: 50px; height: 50px;"></div>';

    axe.setup(fixture);
    const vNode = axe.utils.getNodeFromTree(target);
    const rects = getTargetRects(vNode);
    assert.deepEqual(rects, [vNode.actualNode.getBoundingClientRect()]);
  });

  it('uses client rects if target is inline', () => {
    const vNode = queryFixture(html`
      <div style="width: 20px">
        <a href="#" id="target">hello world</a>
      </div>
    `);
    const rects = getTargetRects(vNode);
    assert.deepEqual(rects, Array.from(vNode.actualNode.getClientRects()));
  });

  describe('with too many overlapping elements', () => {
    const { DOMRect } = window;
    let rectCount;

    const catchError = vNode => {
      try {
        getTargetRects(vNode);
      } catch (err) {
        return err;
      }
      assert.fail('getTargetRects did not throw');
    };

    beforeEach(() => {
      rectCount = 0;
      window.DOMRect = class extends DOMRect {
        constructor(...args) {
          super(...args);
          rectCount++;
        }
      };
    });

    afterEach(() => {
      window.DOMRect = DOMRect;
    });

    const createPage = count => {
      const buttons = Array.from({ length: count }, (_, i) => {
        const left = (i * 7919) % 1180;
        const top = (i * 104729) % 680;
        return `<button style="position: absolute; left: ${left}px; top: ${top}px; width: 12px; height: 12px; padding: 0"></button>`;
      });
      return html`
        <div
          id="target"
          role="button"
          tabindex="0"
          style="position: absolute; left: 0; top: 0; width: 1200px; height: 700px"
        ></div>
        ${buttons.join('')}
      `;
    };

    it('splits the target once during a run', () => {
      const vNode = queryFixture(createPage(60));
      axe._cache.set('isRunning', true);

      const first = catchError(vNode);
      assert.equal(first.message, 'splitRects: Too many rects');
      assert.isAbove(rectCount, 4000);

      rectCount = 0;
      const second = catchError(vNode);
      assert.equal(second.message, first.message);
      assert.equal(rectCount, 0);
    });

    it('throws a new error each time', () => {
      const vNode = queryFixture(createPage(60));
      axe._cache.set('isRunning', true);

      const first = catchError(vNode);
      first.message = 'changed';
      first.errorNode = {};
      const second = catchError(vNode);
      assert.notEqual(second, first);
      assert.equal(second.message, 'splitRects: Too many rects');
      assert.notProperty(second, 'errorNode');
    });

    it('remembers the failure of one target only', () => {
      const vNode = queryFixture(createPage(60));
      const vButton = axe.utils.querySelectorAll(axe._tree, 'button')[0];
      axe._cache.set('isRunning', true);

      catchError(vNode);
      assert.lengthOf(getTargetRects(vButton), 1);
    });

    it('does not remember the failure outside a run', () => {
      const vNode = queryFixture(createPage(60));

      catchError(vNode);
      rectCount = 0;
      catchError(vNode);
      assert.isAbove(rectCount, 4000);
    });

    it('does not remember an unknown error', () => {
      const vNode = queryFixture(createPage(1));
      const vButton = axe.utils.querySelectorAll(axe._tree, 'button')[0];
      const unknown = new TypeError('unknown');
      axe._cache.set('isRunning', true);
      getTargetRects(vButton);

      window.DOMRect = class {
        constructor() {
          throw unknown;
        }
      };
      assert.equal(catchError(vNode), unknown);
      window.DOMRect = DOMRect;
      assert.lengthOf(getTargetRects(vNode), 2);
    });

    it('reports each neighbor, and forgets the failure after the run', async () => {
      fixture.innerHTML = createPage(60);
      const options = { runOnly: ['target-size'], elementRef: true };
      const getMessageKeys = ({ incomplete }) =>
        incomplete.flatMap(({ nodes }) =>
          nodes.map(({ element, any }) => [
            element,
            any.find(({ id }) => id === 'target-offset').data.messageKey
          ])
        );

      const buttons = [...fixture.querySelectorAll('button')];
      const keys = getMessageKeys(await axe.run(fixture, options));
      assert.deepEqual(
        keys,
        buttons.map(button => [button, 'tooManyRects'])
      );
      assert.isBelow(rectCount, 50000);

      buttons.slice(1).forEach(button => button.remove());
      assert.lengthOf(getMessageKeys(await axe.run(fixture, options)), 0);
    });
  });
});
