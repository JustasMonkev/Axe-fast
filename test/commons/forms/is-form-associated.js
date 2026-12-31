describe('forms.isFormAssociated', () => {
  const { isFormAssociated } = axe.commons.forms;
  const { queryFixture } = axe.testUtils;

  it('uses the definition even when internals are unavailable', () => {
    const vNode = queryFixture(
      '<testutils-form-element id="target"></testutils-form-element>'
    );
    vNode.elementInternals = undefined;

    assert.isTrue(isFormAssociated(vNode));
  });

  it('uses the definition for a custom element that is not form-associated', () => {
    const vNode = queryFixture(
      '<testutils-element id="target"></testutils-element>'
    );

    assert.isFalse(isFormAssociated(vNode));
  });

  it('reports both unnamed textboxes when one shadows customElementRegistry', async () => {
    const fixture = document.getElementById('fixture');
    fixture.innerHTML = `
      <div id="plain" role="textbox"></div>
      <testutils-element id="custom" role="textbox"></testutils-element>
    `;
    Object.defineProperty(
      fixture.querySelector('#custom'),
      'customElementRegistry',
      {
        get: () => ({})
      }
    );

    const { violations, incomplete } = await axe.run(fixture, {
      runOnly: ['aria-input-field-name']
    });
    assert.lengthOf(incomplete, 0);
    assert.deepEqual(
      violations.map(({ nodes }) => nodes.map(({ target }) => target)),
      [[['#plain'], ['#custom']]]
    );
  });

  it('uses the definition without reading a custom registry getter', () => {
    const vNode = queryFixture(
      '<testutils-form-element id="target"></testutils-form-element>'
    );
    vNode.elementInternals = undefined;
    Object.defineProperty(vNode.actualNode, 'customElementRegistry', {
      get() {
        throw new Error('Not a registry');
      }
    });

    assert.isTrue(isFormAssociated(vNode));
  });

  ('customElementRegistry' in Element.prototype ? it : it.skip)(
    'uses a scoped definition when the document has a different definition',
    () => {
      const registry = new CustomElementRegistry();
      registry.define(
        'testutils-element',
        class extends HTMLElement {
          static formAssociated = true;
        }
      );
      const node = document.createElement('testutils-element', {
        customElementRegistry: registry
      });

      assert.isTrue(isFormAssociated(new axe.VirtualNode(node)));
    }
  );

  it('uses serialized labels when no definition is available', () => {
    const vNode = new axe.SerialVirtualNode({ nodeName: 'custom-input' });
    vNode.elementInternals = { labels: [document.createElement('label')] };

    assert.isTrue(isFormAssociated(vNode));
  });

  it('uses captured labels of a DOM element when no definition is available', () => {
    const vNode = queryFixture('<custom-input id="target"></custom-input>');
    vNode.elementInternals = { labels: [document.createElement('label')] };

    assert.isTrue(isFormAssociated(vNode));
  });

  it('uses serialized internals over an unrelated local definition', () => {
    const vNode = new axe.SerialVirtualNode({ nodeName: 'testutils-element' });
    vNode.elementInternals = { labels: [document.createElement('label')] };

    assert.isTrue(isFormAssociated(vNode));
  });

  it('uses a known definition when serialized internals are unavailable', () => {
    const vNode = new axe.SerialVirtualNode({
      nodeName: 'testutils-form-element'
    });

    assert.isTrue(isFormAssociated(vNode));
  });

  it('returns false for an undefined element without serialized labels', () => {
    const vNode = new axe.SerialVirtualNode({ nodeName: 'custom-input' });

    assert.isFalse(isFormAssociated(vNode));
  });
});
