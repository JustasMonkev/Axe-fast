import {
  getRootNode,
  isHiddenForEveryone,
  isVisibleToScreenReaders,
  getResolvedRefs
} from '../../commons/dom';
import getExplicitLabels from '../../commons/dom/get-explicit-labels';
import { getNodeName, getRelative } from '../../core/utils/native-props';

function multipleLabelEvaluate(node, options, virtualNode) {
  let parent = node.parentNode;
  let root = getRootNode(node);
  root = root.documentElement || root;
  let labels = getExplicitLabels(root, virtualNode.attr('id'));

  if (labels.length) {
    // filter out CSS hidden labels because they're fine
    labels = labels.filter(label => !isHiddenForEveryone(label));
  }

  while (parent) {
    if (
      getNodeName(parent).toUpperCase() === 'LABEL' &&
      labels.indexOf(parent) === -1
    ) {
      labels.push(parent);
    }
    parent = getRelative(parent, 'parentNode');
  }

  this.relatedNodes(labels);

  // more than 1 CSS visible label
  if (labels.length > 1) {
    const ATVisibleLabels = labels.filter(label =>
      isVisibleToScreenReaders(label)
    );
    // more than 1 AT visible label will fail IOS/Safari/VO even with aria-labelledby
    if (ATVisibleLabels.length > 1) {
      return undefined;
    }
    // make sure the ONE AT visible label is in the list of idRefs of aria-labelledby
    const labelledby = getResolvedRefs(node, 'aria-labelledby');
    return !labelledby.some(ref => ref?.actualNode === ATVisibleLabels[0])
      ? undefined
      : false;
  }

  // only 1 CSS visible label
  return false;
}

export default multipleLabelEvaluate;
