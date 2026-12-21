import { isVisibleOnScreen } from '../commons/dom';
import { memoize } from '../core/utils';

/**
 * Only test elements that have visible text, of their own or in a descendant.
 * An element that is not visible can still have a visible descendant. Which
 * text gets its spacing from the element is decided by the checks.
 * @param {HTMLElement} node
 * @param {VirtualNode} virtualNode
 * @return {Boolean}
 */
export default function avoidInlineSpacingMatches(node, virtualNode) {
  return hasVisibleText(virtualNode);
}

/**
 * Same outcome as `visibleVirtual(vNode) !== ''`, without having to build the
 * text of the whole subtree for every matched ancestor
 */
const hasVisibleText = memoize(
  function hasVisibleTextMemoized(vNode) {
    return vNode.children.some(child => {
      const { nodeType, nodeName, nodeValue } = child.props;
      if (nodeType === 3) {
        return (
          !!nodeValue?.trim() && (!vNode.actualNode || isVisibleOnScreen(vNode))
        );
      }
      return nodeName !== 'br' && hasVisibleText(child);
    });
  },
  { primitive: true }
);
