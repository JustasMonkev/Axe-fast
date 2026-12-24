import getTargetNeighbors from './get-target-neighbors';
import { splitRects } from '../math';
import memoize from '../../core/utils/memoize';

export default memoize(getTargetRects, { primitive: true });

/**
 * Return all unobscured rects of a target.
 * @see https://www.w3.org/TR/WCAG22/#dfn-bounding-boxes
 * @param {VitualNode} vNode
 * @return {DOMRect[]}
 */
function getTargetRects(vNode) {
  const display = vNode.getComputedStylePropertyValue('display');
  const nodeRects =
    display === 'inline' ? vNode.clientRects : [vNode.boundingClientRect];
  const { obscuringElms } = getTargetNeighbors(vNode);

  if (!obscuringElms.length) {
    return nodeRects;
  }

  const obscuringRects = obscuringElms
    .map(overlappingVNode => {
      const overlappingDisplay =
        overlappingVNode.getComputedStylePropertyValue('display');
      return overlappingDisplay === 'inline'
        ? overlappingVNode.clientRects
        : overlappingVNode.boundingClientRect;
    })
    .flat(Infinity);
  return splitRects(nodeRects, obscuringRects);
}
