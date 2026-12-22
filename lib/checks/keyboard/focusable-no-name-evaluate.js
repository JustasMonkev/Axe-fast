import { isInTabOrder } from '../../commons/dom';
import { accessibleTextVirtual, sanitize } from '../../commons/text';
import generatedText from '../../commons/text/generated-text';

function focusableNoNameEvaluate(node, options, virtualNode) {
  if (!isInTabOrder(virtualNode)) {
    return false;
  }

  try {
    if (accessibleTextVirtual(virtualNode)) {
      return false;
    }
    return sanitize(generatedText(virtualNode)) ? undefined : true;
  } catch {
    return undefined;
  }
}

export default focusableNoNameEvaluate;
