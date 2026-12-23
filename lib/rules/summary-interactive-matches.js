import getExplicitRole from '../commons/aria/get-explicit-role';
import { hasConflictResolution } from '../commons/aria/get-role';
import { matches } from '../core/utils';

export default function summaryIsInteractiveMatches(_, virtualNode) {
  // Summary only interactive if its real DOM parent is a details element
  const parent = virtualNode.parent;
  if (parent.props.nodeName !== 'details' || isSlottedElm(virtualNode)) {
    return false;
  }
  // Only the first summary element is interactive
  const firstSummary = parent.children.find(
    child => child.props.nodeName === 'summary'
  );
  if (firstSummary !== virtualNode) {
    return false;
  }
  const role = getExplicitRole(virtualNode, { fallback: true, dpub: true });
  if (!role) {
    return true;
  }
  if (['none', 'presentation'].includes(role)) {
    return hasConflictResolution(virtualNode);
  }
  return !matches(virtualNode, `[role="${role}"]`);
}

function isSlottedElm(vNode) {
  // Normally this wouldn't be enough, but since we know parent is a details
  // element, we can ignore edge cases like slot being the real parent
  const domParent = vNode.actualNode?.parentElement;
  return domParent && domParent !== vNode.parent.actualNode;
}
