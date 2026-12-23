import accessibleTextVirtual from './accessible-text-virtual';
import sanitize from './sanitize';
import generatedText from './generated-text';
import getExplicitLabels from '../dom/get-explicit-labels';
import getRootNode from '../dom/get-root-node';
import isVisibleToScreenReaders from '../dom/is-visible-to-screenreader';
import { labelableElements } from '../matches/has-label-control';
import { closest, getNodeFromTree } from '../../core/utils';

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
    labelableElements.includes(virtualNode.props.nodeName) &&
    (closest(virtualNode, 'label') ||
      (id && getExplicitLabels(getRootNode(virtualNode.actualNode), id).length))
  );
}

function hasText(label, startNode) {
  return (
    label.hasAttr('aria-labelledby') ||
    sanitize(
      accessibleTextVirtual(label, { inControlContext: true, startNode })
    ) !== '' ||
    sanitize(generatedText(label, startNode)) !== ''
  );
}
