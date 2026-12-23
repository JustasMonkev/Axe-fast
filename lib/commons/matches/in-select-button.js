import fromPrimitive from './from-primitive';

export default function inSelectButton(vNode, matcher) {
  while (vNode && vNode.props.nodeName !== 'button') {
    vNode = vNode.parent;
  }

  const parent = vNode?.parent;
  if (parent?.props.nodeName !== 'select') {
    return fromPrimitive(false, matcher);
  }

  const firstElement = parent.children.find(
    ({ props }) => props.nodeType === 1
  );
  return fromPrimitive(firstElement === vNode, matcher);
}
