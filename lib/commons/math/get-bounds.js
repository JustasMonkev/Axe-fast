export default function getBounds(vNode) {
  if (!vNode._bounds) {
    const { left, top, right, bottom, width, height } =
      vNode.boundingClientRect;
    vNode._bounds = { left, top, right, bottom, width, height };
  }
  return vNode._bounds;
}
