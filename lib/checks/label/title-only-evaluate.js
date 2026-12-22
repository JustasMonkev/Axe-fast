import { labelVirtual, titleText } from '../../commons/text';

function titleOnlyEvaluate(node, options, virtualNode) {
  return !labelVirtual(virtualNode) && !!titleText(virtualNode);
}

export default titleOnlyEvaluate;
