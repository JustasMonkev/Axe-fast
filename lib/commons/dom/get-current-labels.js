import lookUpById from '../../core/utils/look-up-by-id';

export default function getCurrentLabels(root, id, search) {
  const labels = lookUpById(root, id, getLabelsById, search);
  return [...(labels ?? [])];
}

function getLabelsById(root) {
  const labelsById = new Map();
  for (const label of root.querySelectorAll('label[for]')) {
    const htmlFor = label.getAttribute('for');
    const labels = labelsById.get(htmlFor);
    if (labels) {
      labels.push(label);
    } else {
      labelsById.set(htmlFor, [label]);
    }
  }
  return labelsById;
}
