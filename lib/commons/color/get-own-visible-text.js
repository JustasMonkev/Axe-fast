import visibleVirtual from '../text/visible-virtual';
import { memoizeDuringRun } from '../../core/utils/memoize';

/**
 * Get the visible text of a node, without the text of its descendants
 * @private
 * @param {VirtualNode} vNode
 * @return {String}
 */
export default memoizeDuringRun(function getOwnVisibleText(vNode) {
  return visibleVirtual(vNode, false, true);
});
