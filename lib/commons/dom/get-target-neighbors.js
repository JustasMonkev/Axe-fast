import findNearbyElms from './find-nearby-elms';
import isInTabOrder from './is-in-tab-order';
import { hasVisualOverlap } from '../math';
import memoize from '../../core/utils/memoize';
import { contains } from '../../core/utils';

/**
 * Find the elements near a target, split by how they affect its size.
 * @param {VirtualNode} vNode
 * @return {{ content: VirtualNode[], obscuringElms: VirtualNode[] }} content of the target that is not a target itself, and elements that cover a part of the target
 */
const getTargetNeighbors = memoize(
  function getTargetNeighborsMemoized(vNode) {
    const content = [];
    const obscuringElms = [];
    for (const vNeighbor of findNearbyElms(vNode)) {
      if (isDescendantNotInTabOrder(vNode, vNeighbor)) {
        content.push(vNeighbor);
      } else if (
        hasVisualOverlap(vNode, vNeighbor) &&
        vNeighbor.getComputedStylePropertyValue('pointer-events') !== 'none'
      ) {
        obscuringElms.push(vNeighbor);
      }
    }
    return { content, obscuringElms };
  },
  { primitive: true }
);

export default getTargetNeighbors;

function isDescendantNotInTabOrder(vAncestor, vNode) {
  return (
    vNode.nodeIndex > vAncestor.nodeIndex &&
    contains(vAncestor, vNode) &&
    !isInTabOrder(vNode)
  );
}
