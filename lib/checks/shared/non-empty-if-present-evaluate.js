import { sanitize } from '../../commons/text';
import hasOnlyEmptyLabels from '../../commons/text/has-only-empty-labels';

function nonEmptyIfPresentEvaluate(node, options, virtualNode) {
  // Check for 'default' names, which are given to reset and submit buttons
  const nodeName = virtualNode.props.nodeName;
  const type = (virtualNode.attr('type') || '').toLowerCase();
  const label = virtualNode.attr('value');

  if (sanitize(label)) {
    this.data({
      messageKey: 'has-label'
    });
  }

  if (
    nodeName !== 'input' ||
    !['submit', 'reset'].includes(type) ||
    label !== null
  ) {
    return false;
  }

  if (hasOnlyEmptyLabels(virtualNode)) {
    this.data({
      messageKey: 'emptyLabel'
    });
    return false;
  }
  return true;
}

export default nonEmptyIfPresentEvaluate;
