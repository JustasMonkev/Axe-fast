import { labelVirtual, titleText } from '../../commons/text';
import { isVisibleOnScreen } from '../../commons/dom';

function titleOnlyEvaluate(node, options, virtualNode) {
  return (
    !labelVirtual(virtualNode) &&
    !!titleText(virtualNode) &&
    isVisibleOnScreen(virtualNode)
  );
}

export default titleOnlyEvaluate;
