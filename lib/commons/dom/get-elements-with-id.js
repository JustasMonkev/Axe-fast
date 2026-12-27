import cache from '../../core/base/cache';
import { escapeSelector } from '../../core/utils';
import memoize from '../../core/utils/memoize';
import { callNative } from '../../core/utils/native-props';

export default function getElementsWithId(root, id) {
  return cache.get('isRunning')
    ? (getElementsById(root).get(id) ?? [])
    : [...root.querySelectorAll(`[id="${escapeSelector(id)}"]`)];
}

const getElementsById = memoize(function getElementsByIdMemoized(root) {
  const elementsById = new Map();
  for (const element of root.querySelectorAll('[id]')) {
    const id = callNative(element, 'getAttribute', 'id');
    const elements = elementsById.get(id);
    if (elements) {
      elements.push(element);
    } else {
      elementsById.set(id, [element]);
    }
  }
  return elementsById;
});
