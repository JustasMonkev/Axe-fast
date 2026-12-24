describe('dom.visuallyOverlaps', () => {
  const html = axe.testUtils.html;

  const fixture = document.getElementById('fixture');

  afterEach(() => {
    document.getElementById('fixture').innerHTML = '';
  });

  it('should return true when element is trivially contained', () => {
    fixture.innerHTML = html`
      <div style="height: 40px; width: 30px; background-color: red;">
        <div
          id="target"
          style="height: 20px; width: 15px; background-color: green;"
        ></div>
      </div>
    `;
    const target = fixture.querySelector('#target');
    const targetRect = target.getBoundingClientRect();
    assert.isTrue(
      axe.commons.dom.visuallyOverlaps(targetRect, target.parentNode)
    );
  });

  it('should return false when rect has no overlap', () => {
    fixture.innerHTML = html`
      <div
        style="position: absolute; top: 0px; left: 0px; height: 40px;
       width: 30px; background-color: red;"
      >
        <div
          id="target"
          style="position: absolute; top: 50px; left: 0px; height: 20px;
       width: 45px; background-color: green;"
        ></div>
      </div>
    `;
    const target = fixture.querySelector('#target');
    const targetRect = target.getBoundingClientRect();

    assert.isFalse(
      axe.commons.dom.visuallyOverlaps(targetRect, target.parentNode)
    );
  });

  it('should return true when rect has overlap', () => {
    fixture.innerHTML = html`
      <div
        style="position: absolute; top: 0px; left: 0px;; height: 40px; width: 30px;
       background-color: red;"
      >
        <div
          id="target"
          style="position: absolute; top: 0px; left: 0px; height: 20px;
       width: 45px; background-color: green;"
        ></div>
      </div>
    `;
    const target = fixture.querySelector('#target');
    const targetRect = target.getBoundingClientRect();
    assert.isTrue(
      axe.commons.dom.visuallyOverlaps(targetRect, target.parentNode)
    );
  });

  it('should return true when container is scrollable and rect is in the scroll area', () => {
    fixture.innerHTML = html`
      <div
        style="position: relative; height: 40px; width: 30px; overflow: scroll;"
      >
        <div
          id="target"
          style="position: absolute; top: 60px; height: 20px; width: 45px;"
        ></div>
      </div>
    `;
    const target = fixture.querySelector('#target');
    const targetRect = target.getBoundingClientRect();
    assert.isTrue(
      axe.commons.dom.visuallyOverlaps(targetRect, target.parentNode)
    );
  });

  it('should return false when container has overflow hidden and rect is in the scroll area', () => {
    fixture.innerHTML = html`
      <div
        style="position: relative; height: 40px; width: 30px; overflow: hidden;"
      >
        <div
          id="target"
          style="position: absolute; top: 60px; height: 20px; width: 45px;"
        ></div>
      </div>
    `;
    const target = fixture.querySelector('#target');
    const targetRect = target.getBoundingClientRect();
    assert.isFalse(
      axe.commons.dom.visuallyOverlaps(targetRect, target.parentNode)
    );
  });

  it('should only count overflow in the direction that scrolls', () => {
    fixture.innerHTML = html`
      <div
        style="position: relative; height: 40px; width: 30px; overflow-x: hidden; overflow-y: auto;"
      >
        <div
          id="below"
          style="position: absolute; top: 60px; height: 20px; width: 15px;"
        ></div>
        <div
          id="right"
          style="position: absolute; top: 0; left: 60px; height: 20px; width: 15px;"
        ></div>
      </div>
    `;
    const below = fixture.querySelector('#below');
    const right = fixture.querySelector('#right');
    assert.isTrue(
      axe.commons.dom.visuallyOverlaps(
        below.getBoundingClientRect(),
        below.parentNode
      )
    );
    assert.isFalse(
      axe.commons.dom.visuallyOverlaps(
        right.getBoundingClientRect(),
        right.parentNode
      )
    );
  });

  it('uses the current position outside a run', () => {
    const parent = axe.testUtils.queryFixture(
      '<div id="target" style="position: absolute; top: 0; left: 0; width: 9px; height: 9px"></div>'
    ).actualNode;
    const rect = new DOMRect(0, 0, 9, 9);
    assert.isTrue(axe.commons.dom.visuallyOverlaps(rect, parent));
    parent.style.left = '50px';
    assert.isFalse(axe.commons.dom.visuallyOverlaps(rect, parent));
  });
});
