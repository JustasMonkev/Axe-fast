import cache from '../../core/base/cache';

/**
 * Get all label elements that reference an id with the `for` attribute. Labels
 * are only queried once per root, instead of once for every labelable element.
 * @param {Document|DocumentFragment|Element} root
 * @param {String} id
 * @return {Element[]}
 */
export default function getExplicitLabels(root, id) {
  const labelsByRoot = cache.get('explicitLabelsByRoot', () => new Map());

  let labelsById = labelsByRoot.get(root);
  if (!labelsById) {
    labelsById = new Map();
    labelsByRoot.set(root, labelsById);

    for (const label of Array.from(root.querySelectorAll('label[for]'))) {
      const htmlFor = label.getAttribute('for');
      if (!labelsById.has(htmlFor)) {
        labelsById.set(htmlFor, []);
      }
      labelsById.get(htmlFor).push(label);
    }
  }

  return [...(labelsById.get(String(id)) ?? [])];
}
