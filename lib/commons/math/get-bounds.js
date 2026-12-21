/**
 * Return the edges of the bounding client rect of a node as a plain object.
 * Reading them from a DOMRect calls into the browser, which adds up when a node
 * is compared to everything around it.
 * @param {VirtualNode} vNode
 * @returns {{left: number, top: number, right: number, bottom: number}}
 */
export default function getBounds(vNode) {
  if (!vNode._bounds) {
    const { left, top, right, bottom } = vNode.boundingClientRect;
    vNode._bounds = { left, top, right, bottom };
  }
  return vNode._bounds;
}
