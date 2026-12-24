/**
 * Get the sides of the bounding rect of a node. Each side of a DOMRect takes a
 * call into the browser, so they are read once.
 * @private
 * @param {VirtualNode} vNode
 * @return {Object}
 */
export default function getBounds(vNode) {
  if (!vNode._bounds) {
    const { left, top, right, bottom, width, height } =
      vNode.boundingClientRect;
    vNode._bounds = { left, top, right, bottom, width, height };
  }
  return vNode._bounds;
}
