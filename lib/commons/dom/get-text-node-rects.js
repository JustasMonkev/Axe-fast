import cache from '../../core/base/cache';
import { memoizeDuringRun } from '../../core/utils/memoize';

export default memoizeDuringRun(function getTextNodeRects(textNode) {
  const range = cache.get('textRange', () => document.createRange());
  range.selectNodeContents(textNode);
  const clientRects = range.getClientRects();
  const rects = [];
  for (let i = 0; i < clientRects.length; i++) {
    rects.push(clientRects[i]);
  }
  return rects;
});
