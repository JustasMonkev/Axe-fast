import getTargetNeighbors from './get-target-neighbors';
import { splitRects } from '../math';
import memoize, { memoizeDuringRun } from '../../core/utils/memoize';

export default memoize(getTargetRects, { primitive: true });

const splitTargetRects = memoizeDuringRun(getRectsOrErrorMessage);

/**
 * Return all unobscured rects of a target.
 * @see https://www.w3.org/TR/WCAG22/#dfn-bounding-boxes
 * @param {VitualNode} vNode
 * @return {DOMRect[]}
 */
function getTargetRects(vNode) {
  const rects = splitTargetRects(vNode);
  if (typeof rects === 'string') {
    throw new Error(rects);
  }
  return rects;
}

function getRectsOrErrorMessage(vNode) {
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
  try {
    return splitRects(nodeRects, obscuringRects);
  } catch (err) {
    if (err.message?.startsWith('splitRects')) {
      return err.message;
    }
    throw err;
  }
}
