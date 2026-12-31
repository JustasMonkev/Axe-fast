/**
 * Determine whether a custom element participates in forms.
 * @param {VirtualNode} vNode
 * @returns {Boolean}
 */
export default function isFormAssociated(vNode) {
  const { actualNode, props } = vNode;
  if (!props.nodeName.includes('-')) {
    return false;
  }

  if (!actualNode && vNode.elementInternals) {
    return !!vNode.elementInternals.labels;
  }

  const view = actualNode?.ownerDocument.defaultView ?? window;
  const registry =
    actualNode && 'customElementRegistry' in view.Element.prototype
      ? Reflect.get(view.Element.prototype, 'customElementRegistry', actualNode)
      : view.customElements;
  const definition = registry?.get(props.nodeName);
  return definition
    ? !!definition.formAssociated
    : !!vNode.elementInternals?.labels;
}
