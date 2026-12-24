function ariaAllowedAttrMatches(node, virtualNode) {
  return virtualNode.attrNames.some(attr => attr.startsWith('aria-'));
}

export default ariaAllowedAttrMatches;
