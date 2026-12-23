import { getRootNode, isVisibleToScreenReaders } from '../../commons/dom';
import { escapeSelector, getNodeFromTree } from '../../core/utils';

function duplicateIdEvaluate(node, options, virtualNode) {
  const id = virtualNode.attr('id').trim();
  // Since empty ID's are not meaningful and are ignored by Edge, we'll
  // let those pass.
  if (!id) {
    return true;
  }
  const root = getRootNode(node);
  const matchingNodes = Array.from(
    root.querySelectorAll(`[id="${escapeSelector(id)}"]`)
  ).filter(foundNode => foundNode !== node);

  const data = { id };
  if (matchingNodes.length) {
    this.relatedNodes(matchingNodes);
    const vNodes = [
      virtualNode,
      ...matchingNodes.map(foundNode => getNodeFromTree(foundNode))
    ];
    if (!vNodes.every(vNode => vNode && isVisibleToScreenReaders(vNode))) {
      data.messageKey = 'hidden';
    }
  }
  this.data(data);

  return matchingNodes.length === 0;
}

export default duplicateIdEvaluate;
