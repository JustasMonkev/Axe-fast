import { sanitize, subtreeText } from '../../commons/text';
import generatedText from '../../commons/text/generated-text';

export default function hasTextContentEvaluate(node, options, virtualNode) {
  try {
    if (sanitize(subtreeText(virtualNode)) !== '') {
      return true;
    }
    if (sanitize(generatedText(virtualNode)) !== '') {
      this.data({ messageKey: 'cssSymbol' });
      return undefined;
    }
    return false;
  } catch {
    return undefined;
  }
}
