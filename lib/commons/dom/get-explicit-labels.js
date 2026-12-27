import cache from '../../core/base/cache';
import { escapeSelector } from '../../core/utils';
import memoize from '../../core/utils/memoize';

export default function getExplicitLabels(root, id) {
  return cache.get('isRunning')
    ? [...(getLabelsById(root).get(String(id)) ?? [])]
    : [...root.querySelectorAll(`label[for="${escapeSelector(id)}"]`)];
}

const getLabelsById = memoize(function getLabelsByIdMemoized(root) {
  const labelsById = new Map();
  for (const label of root.querySelectorAll('label[for]')) {
    const htmlFor = label.getAttribute('for');
    labelsById.set(htmlFor, [...(labelsById.get(htmlFor) ?? []), label]);
  }
  return labelsById.set('null', [
    ...root.querySelectorAll('label[for="null"]')
  ]);
});
