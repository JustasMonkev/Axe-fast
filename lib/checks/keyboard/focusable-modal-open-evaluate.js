import { isModalOpen } from '../../commons/dom';
import getHiddenTabbableElements from '../../commons/dom/get-hidden-tabbable-elements';

function focusableModalOpenEvaluate(node, options, virtualNode) {
  const tabbableElements = getHiddenTabbableElements(virtualNode).map(
    ({ actualNode }) => actualNode
  );

  if (!tabbableElements || !tabbableElements.length) {
    return true;
  }

  if (isModalOpen()) {
    this.relatedNodes(tabbableElements);
    return undefined;
  }

  return true;
}

export default focusableModalOpenEvaluate;
