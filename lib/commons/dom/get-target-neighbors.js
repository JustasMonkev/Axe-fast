import findNearbyElms from './find-nearby-elms';
import isInTabOrder from './is-in-tab-order';
import { hasVisualOverlap } from '../math';
import memoize from '../../core/utils/memoize';
import { contains } from '../../core/utils';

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
