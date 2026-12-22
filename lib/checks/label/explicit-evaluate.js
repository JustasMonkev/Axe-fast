import { getRootNode } from '../../commons/dom';
import { accessibleText, sanitize } from '../../commons/text';
import getExplicitLabels from '../../commons/dom/get-explicit-labels';

function explicitEvaluate(node, options, virtualNode) {
  if (!virtualNode.attr('id')) {
    return false;
  }
  if (!virtualNode.actualNode) {
    return undefined;
  }

  const root = getRootNode(virtualNode.actualNode);
  const labels = getExplicitLabels(root, virtualNode.attr('id'));
  this.relatedNodes(labels);

  if (!labels.length) {
    return false;
  }

  try {
    return labels.some(label => {
      const explicitLabel = sanitize(
        accessibleText(label, {
          inControlContext: true,
          startNode: virtualNode
        })
      );
      this.data({ explicitLabel });
      return !!explicitLabel;
    });
  } catch {
    return undefined;
  }
}

export default explicitEvaluate;
