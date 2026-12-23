import { isVisibleToScreenReaders } from '../../commons/dom';
import { querySelectorAll } from '../../core/utils';
import { sanitize, subtreeText } from '../../commons/text';
import hasOnlyEmptyLabels from '../../commons/text/has-only-empty-labels';
import generatedText from '../../commons/text/generated-text';

export default function hasTextContentEvaluate(node, options, virtualNode) {
  try {
    const hasText = sanitize(subtreeText(virtualNode)) !== '';
    if (!hasText && sanitize(generatedText(virtualNode)) === '') {
      if (
        virtualNode.children &&
        querySelectorAll(virtualNode, 'img').some(isVisibleToScreenReaders)
      ) {
        this.data({ messageKey: 'noAltText' });
      }
      return false;
    }
    if (hasOnlyEmptyLabels(virtualNode)) {
      this.data({ messageKey: 'emptyLabel' });
      return false;
    }
    if (!hasText) {
      this.data({ messageKey: 'cssSymbol' });
      return undefined;
    }
    return true;
  } catch {
    return undefined;
  }
}
