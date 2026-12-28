import { escapeSelector } from '../../core/utils';
import lookUpById from '../../core/utils/look-up-by-id';
import { callNative } from '../../core/utils/native-props';

export default function getElementsWithId(root, id) {
  const elements = lookUpById(root, id, getElementsById, () =>
    root.querySelectorAll(`[id="${escapeSelector(id)}"]`)
  );
  return [...(elements ?? [])];
}

function getElementsById(root) {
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
}
