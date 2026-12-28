import { memoizeDuringRun } from '../../core/utils/memoize';

export default function getExplicitLabels(root, id) {
  return [...(getLabelsById(root).get(String(id)) ?? [])];
}

const getLabelsById = memoizeDuringRun(function getLabelsByIdMemoized(root) {
  const labelsById = new Map();
  for (const label of root.querySelectorAll('label[for]')) {
    const htmlFor = label.getAttribute('for');
    labelsById.set(htmlFor, [...(labelsById.get(htmlFor) ?? []), label]);
  }
  return labelsById.set('null', [
    ...root.querySelectorAll('label[for="null"]')
  ]);
});
