import visibleVirtual from '../text/visible-virtual';
import { memoizeDuringRun } from '../../core/utils/memoize';

export default memoizeDuringRun(function getOwnVisibleText(vNode) {
  return visibleVirtual(vNode, false, true);
});
