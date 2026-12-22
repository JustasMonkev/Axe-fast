import fromPrimitive from './from-primitive';

/**
 * Check if a virtual node is, or is inside, a button that is the first child of a select element
 *
 * Note: matches.inSelectButton(vNode) can be indirectly used through
 * matches(vNode, { inSelectButton: boolean })
 *
 * Example:
 * ```js
 * matches.inSelectButton(vNode, true);
 * matches.inSelectButton(vNode, false);
 * ```
 *
 * @param {VirtualNode} vNode
 * @param {Object} matcher
 * @returns {Boolean}
 */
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
