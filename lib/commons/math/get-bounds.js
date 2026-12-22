export default function getBounds(vNode) {
  if (!vNode._bounds) {
    const { left, top, right, bottom } = vNode.boundingClientRect;
    vNode._bounds = { left, top, right, bottom };
  }
  return vNode._bounds;
}
