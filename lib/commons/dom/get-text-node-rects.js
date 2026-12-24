import cache from '../../core/base/cache';
import { memoizeDuringRun } from '../../core/utils/memoize';

/**
 * Get the client rects of the content of a text node
 * @private
 * @param {Text} textNode
 * @return {DOMRect[]}
 */
export default memoizeDuringRun(function getTextNodeRects(textNode) {
  const range = cache.get('textRange', () => document.createRange());
  range.selectNodeContents(textNode);
  return Array.from(range.getClientRects());
});
