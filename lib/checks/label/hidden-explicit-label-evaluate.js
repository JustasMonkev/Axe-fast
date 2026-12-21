import { getRootNode, isVisibleToScreenReaders } from '../../commons/dom';
import { accessibleTextVirtual } from '../../commons/text';
import getExplicitLabels from '../../commons/dom/get-explicit-labels';

function hiddenExplicitLabelEvaluate(node, options, virtualNode) {
  if (virtualNode.hasAttr('id')) {
    if (!virtualNode.actualNode) {
      return undefined;
    }

    const root = getRootNode(node);
    const [label] = getExplicitLabels(root, virtualNode.attr('id'));

    if (label && !isVisibleToScreenReaders(label)) {
      let name;
      try {
        name = accessibleTextVirtual(virtualNode).trim();
      } catch {
        return undefined;
      }

      const isNameEmpty = name === '';
      return isNameEmpty;
    }
  }
  return false;
}

export default hiddenExplicitLabelEvaluate;
