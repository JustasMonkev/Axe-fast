import { ariaHidden } from '../commons/dom/visibility-methods';
import { memoizeDuringRun } from '../core/utils';

/**
 * Only match the outer-most `aria-hidden=true` element
 * @return {Boolean}
 */
export default function ariaHiddenFocusMatches(node, virtualNode) {
  return (
    ariaHidden(virtualNode) &&
    (!virtualNode.parent || !isInAriaHidden(virtualNode.parent))
  );
}

const isInAriaHidden = memoizeDuringRun(function isInAriaHiddenMemoized(vNode) {
  if (ariaHidden(vNode) && (vNode.attr('aria-hidden') ?? 'true') === 'true') {
    return true;
  }

  return !!vNode.parent && isInAriaHidden(vNode.parent);
});
