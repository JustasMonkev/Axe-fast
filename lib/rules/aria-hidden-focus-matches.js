import { getAriaValue } from '../commons/aria';
import { memoize } from '../core/utils';

/**
 * Only match the outer-most `aria-hidden=true` element
 * @return {Boolean}
 */
export default function ariaHiddenFocusMatches(node, virtualNode) {
  return !virtualNode.parent || !isInAriaHidden(virtualNode.parent);
}

const isInAriaHidden = memoize(
  function isInAriaHiddenMemoized(vNode) {
    if (getAriaValue(vNode, 'aria-hidden').value === 'true') {
      return true;
    }

    return !!vNode.parent && isInAriaHidden(vNode.parent);
  },
  { primitive: true }
);
