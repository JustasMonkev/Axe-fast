import memoize from '../../core/utils/memoize';
import { getPositioningParent } from './create-grid';

/**
 * Get all ancestor nodes (including the passed in node) that have overflow:hidden
 * and clip the node, so ancestors its positioning breaks out of are left out
 * @method getOverflowHiddenAncestors
 * @memberof axe.commons.dom
 * @param {VirtualNode} vNode
 * @returns {VirtualNode[]}
 */
const getOverflowHiddenAncestors = memoize(
  function getOverflowHiddenAncestorsMemoized(vNode) {
    const ancestors = [];

    if (!vNode) {
      return ancestors;
    }

    const overflow = vNode.getComputedStylePropertyValue('overflow');

    if (overflow === 'hidden') {
      ancestors.push(vNode);
    }

    return ancestors.concat(
      getOverflowHiddenAncestors(getPositioningParent(vNode))
    );
  },
  { primitive: true }
);

export default getOverflowHiddenAncestors;
