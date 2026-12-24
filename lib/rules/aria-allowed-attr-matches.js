function ariaAllowedAttrMatches(node, virtualNode) {
  const { attrNames } = virtualNode;
  return attrNames.length > 0 && attrNames.some(isAriaAttr);
}

function isAriaAttr(attr) {
  return attr.startsWith('aria-');
}

export default ariaAllowedAttrMatches;
