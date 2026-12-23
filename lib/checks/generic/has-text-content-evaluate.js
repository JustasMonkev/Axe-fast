import { isVisibleToScreenReaders } from '../../commons/dom';
import { querySelectorAll } from '../../core/utils';
import { sanitize, subtreeText } from '../../commons/text';

export default function hasTextContentEvaluate(node, options, virtualNode) {
  try {
    if (sanitize(subtreeText(virtualNode)) !== '') {
      return true;
    }

    if (
      virtualNode.children &&
      querySelectorAll(virtualNode, 'img').some(isVisibleToScreenReaders)
    ) {
      this.data({ messageKey: 'noAltText' });
    }

    return false;
  } catch {
    return undefined;
  }
}
