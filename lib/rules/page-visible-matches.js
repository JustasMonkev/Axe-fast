import { isHiddenForEveryone, isInert } from '../commons/dom';
import { ariaHidden } from '../commons/dom/visibility-methods';

export default function pageVisibleMatches(node, virtualNode) {
  return (
    !ariaHidden(virtualNode) &&
    !isInert(virtualNode, { isAncestor: true }) &&
    !isHiddenForEveryone(virtualNode)
  );
}
