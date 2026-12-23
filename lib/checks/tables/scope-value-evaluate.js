function scopeValueEvaluate(node, options, virtualNode) {
  const value = virtualNode.attr('scope');

  if (options.values.includes(value)) {
    return true;
  }

  if (options.values.includes(value.toLowerCase())) {
    this.data({ messageKey: 'notLowercase' });
  }

  return false;
}

export default scopeValueEvaluate;
