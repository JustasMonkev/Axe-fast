import accessibleTextVirtual from './accessible-text-virtual';
import sanitize from './sanitize';
import generatedText from './generated-text';
import arialabelText from '../aria/arialabel-text';
import arialabelledbyText from '../aria/arialabelledby-text';
import getRole from '../aria/get-role';
import getCurrentLabels from '../dom/get-current-labels';
import getExplicitLabels from '../dom/get-explicit-labels';
import getResolvedRefs from '../dom/get-resolved-refs';
import getRootNode from '../dom/get-root-node';
import { hasChildTextNodes } from '../dom/has-content-virtual';
import isVisibleToScreenReaders from '../dom/is-visible-to-screenreader';
import { labelableElements } from '../matches/has-label-control';
import { closest, escapeSelector, getNodeFromTree } from '../../core/utils';
import { callNative } from '../../core/utils/native-props';

export default function hasOnlyEmptyLabels(virtualNode) {
  if (!virtualNode.actualNode || !mayHaveLabel(virtualNode)) {
    return false;
  }

  const labels = getLabels(virtualNode)
    .map(label => getNodeFromTree(label))
    .filter(label => label && isVisibleToScreenReaders(label));
  return (
    labels.length > 0 && !labels.some(label => hasText(label, virtualNode))
  );
}

function getLabels(virtualNode) {
  const { actualNode } = virtualNode;
  const root = getRootNode(actualNode);
  if (root.nodeType === 9 && actualNode.isConnected) {
    const [label, ...others] = getPossibleLabels(virtualNode, root);
    if (!others.length && label?.control === actualNode) {
      return [label];
    }
  }
  return [...(actualNode.labels ?? [])];
}

function getPossibleLabels(virtualNode, root) {
  const id = virtualNode.attr('id');
  const labels = id
    ? getCurrentLabels(root, id, () =>
        root.querySelectorAll(`label[for="${escapeSelector(id)}"]`)
      )
    : [];
  let label = virtualNode.actualNode.closest('label');
  while (label && labels.length < 2) {
    if (!labels.includes(label)) {
      labels.push(label);
    }
    const { parentElement } = label;
    label = parentElement && callNative(parentElement, 'closest', 'label');
  }
  return labels;
}

function mayHaveLabel(virtualNode) {
  if (!labelableElements.includes(virtualNode.props.nodeName)) {
    return false;
  }

  const id = virtualNode.attr('id');
  return (
    closest(virtualNode, 'label') ||
    (id && getExplicitLabels(getRootNode(virtualNode.actualNode), id).length)
  );
}

function hasText(label, startNode) {
  return (
    sanitize(
      accessibleTextVirtual(label, { inControlContext: true, startNode })
    ) !== '' ||
    sanitize(generatedText(label, startNode, true)) !== '' ||
    hasUnreadText(label, startNode)
  );
}

function hasUnreadText(vNode, startNode, reference) {
  return (
    vNode !== startNode &&
    vNode.props.nodeType === 1 &&
    vNode.props.nodeName !== 'metadata' &&
    (isVisibleToScreenReaders(vNode) ||
      (reference && !isVisibleToScreenReaders(reference))) &&
    (hasChildTextNodes(vNode) ||
      hasRangeValue(vNode) ||
      sanitize(arialabelText(vNode)) !== '' ||
      (!reference && hasReferenceText(vNode, startNode)) ||
      vNode.children.some(child => hasUnreadText(child, startNode, reference)))
  );
}

function hasReferenceText(vNode, startNode) {
  return (
    sanitize(arialabelledbyText(vNode)) !== '' ||
    getResolvedRefs(vNode, 'aria-labelledby').some(
      reference =>
        reference &&
        (sanitize(generatedText(reference, startNode, true)) !== '' ||
          hasUnreadText(reference, startNode, reference))
    )
  );
}

function hasRangeValue(vNode) {
  const role = getRole(vNode);
  return (
    ['meter', 'scrollbar', 'slider', 'spinbutton'].includes(role) ||
    (role === 'progressbar' &&
      ['value', 'aria-valuenow', 'aria-valuetext'].some(name =>
        vNode.hasAttr(name)
      ))
  );
}
