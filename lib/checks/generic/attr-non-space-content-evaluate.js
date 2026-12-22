import { sanitize } from '../../commons/text';
import hasOnlyEmptyLabels from '../../commons/text/has-only-empty-labels';

function attrNonSpaceContentEvaluate(node, options = {}, vNode) {
  if (!options.attribute || typeof options.attribute !== 'string') {
    throw new TypeError(
      'attr-non-space-content requires options.attribute to be a string'
    );
  }

  if (!vNode.hasAttr(options.attribute)) {
    this.data({
      messageKey: 'noAttr'
    });
    return false;
  }

  const attribute = vNode.attr(options.attribute);
  const attributeIsEmpty = !sanitize(attribute);
  if (attributeIsEmpty) {
    this.data({
      messageKey: 'emptyAttr'
    });
    return false;
  }

  if (hasOnlyEmptyLabels(vNode)) {
    this.data({
      messageKey: 'emptyLabel'
    });
    return false;
  }
  return true;
}

export default attrNonSpaceContentEvaluate;
