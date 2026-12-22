import accessibleTextVirtual from './accessible-text-virtual';
import sanitize from './sanitize';
import getExplicitLabels from '../dom/get-explicit-labels';
import getRootNode from '../dom/get-root-node';
import isVisibleToScreenReaders from '../dom/is-visible-to-screenreader';
import { closest, getNodeFromTree } from '../../core/utils';

/**
 * Check if a form control has labels, but none of them has text. Some browsers
 * then give the control an empty name instead of using its title, placeholder,
 * value or content.
 *
 * @param {VirtualNode} virtualNode
 * @return {Boolean}
 */
export default function hasOnlyEmptyLabels(virtualNode) {
  if (!virtualNode.actualNode || !mayHaveLabel(virtualNode)) {
    return false;
  }

  const labels = [...(virtualNode.actualNode.labels ?? [])]
    .map(label => getNodeFromTree(label))
    .filter(label => label && isVisibleToScreenReaders(label));
  return (
    labels.length > 0 && !labels.some(label => hasText(label, virtualNode))
  );
}

function mayHaveLabel(virtualNode) {
  const id = virtualNode.attr('id');
  return (
    'labels' in virtualNode.actualNode &&
    (closest(virtualNode, 'label') ||
      (id && getExplicitLabels(getRootNode(virtualNode.actualNode), id).length))
  );
}

function hasText(label, startNode) {
  return (
    label.hasAttr('aria-labelledby') ||
    sanitize(
      accessibleTextVirtual(label, { inControlContext: true, startNode })
    ) !== ''
  );
}
