import { getRootNode, isVisibleToScreenReaders } from '../../commons/dom';
import getElementsWithId from '../../commons/dom/get-elements-with-id';
import { getNodeFromTree } from '../../core/utils';
import memoize from '../../core/utils/memoize';

function duplicateIdEvaluate(node, options, virtualNode) {
  const id = virtualNode.attr('id').trim();
  // Since empty ID's are not meaningful and are ignored by Edge, we'll
  // let those pass.
  if (!id) {
    return true;
  }
  const nodes = getNodesWithId(getRootNode(node), id);
  const matchingNodes = nodes.filter(foundNode => foundNode !== node);

  const data = { id };
  if (matchingNodes.length) {
    this.relatedNodes(matchingNodes);
    if (!isVisibleToScreenReaders(virtualNode) || !areVisible(nodes)) {
      data.messageKey = 'hidden';
    }
  }
  this.data(data);

  return matchingNodes.length === 0;
}

const getNodesWithId = memoize(function getNodesWithIdMemoized(root, id) {
  return getElementsWithId(root, id);
});

const areVisible = memoize(function areVisibleMemoized(nodes) {
  return nodes.every(node => {
    const vNode = getNodeFromTree(node);
    return vNode && isVisibleToScreenReaders(vNode);
  });
});

export default duplicateIdEvaluate;
