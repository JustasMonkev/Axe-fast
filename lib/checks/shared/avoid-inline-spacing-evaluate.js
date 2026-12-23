import { getRelative } from '../../core/utils/native-props';

function avoidInlineSpacingEvaluate(node, options) {
  const style = getRelative(node, 'style');
  const overriddenProperties = options.cssProperties.filter(property => {
    if (style.getPropertyPriority(property) === `important`) {
      return property;
    }
  });

  if (overriddenProperties.length > 0) {
    this.data(overriddenProperties);
    return false;
  }

  return true;
}

export default avoidInlineSpacingEvaluate;
