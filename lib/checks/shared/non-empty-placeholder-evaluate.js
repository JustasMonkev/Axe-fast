import attrNonSpaceContentEvaluate from '../generic/attr-non-space-content-evaluate';
import { getElementSpec } from '../../commons/standards';

export default function nonEmptyPlaceholderEvaluate(
  node,
  options,
  virtualNode
) {
  if (!attrNonSpaceContentEvaluate.call(this, node, options, virtualNode)) {
    return false;
  }

  const { namingMethods = [] } = getElementSpec(virtualNode);
  if (namingMethods.includes('placeholderText')) {
    return true;
  }

  this.data({ messageKey: 'unsupportedType' });
  return false;
}
