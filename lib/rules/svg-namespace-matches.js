function svgNamespaceMatches(node, virtualNode) {
  // element is svg namespace if it or any of its ancestors is an svg element
  let vNode = virtualNode;
  while (vNode) {
    if (vNode.props.nodeName === 'svg') {
      return true;
    }
    vNode = vNode.parent;
  }
  return false;
}

export default svgNamespaceMatches;
