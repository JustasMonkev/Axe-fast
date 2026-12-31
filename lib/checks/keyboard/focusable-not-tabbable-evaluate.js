import { arialabelledbyText, labelVirtual } from '../../commons/aria';
import { isModalOpen, isVisibleOnScreen } from '../../commons/dom';
import getHiddenTabbableElements from '../../commons/dom/get-hidden-tabbable-elements';
import { hasOwnGeneratedContent } from '../../commons/text/generated-text';

function focusableNotTabbableEvaluate(node, options, virtualNode) {
  const elementsThatCanBeDisabled = [
    'button',
    'fieldset',
    'input',
    'select',
    'textarea'
  ];

  const tabbableElements = getHiddenTabbableElements(virtualNode);

  if (!tabbableElements || !tabbableElements.length) {
    return true;
  }

  const relatedNodes = tabbableElements.filter(vNode => {
    return !elementsThatCanBeDisabled.includes(vNode.props.nodeName);
  });

  this.relatedNodes(relatedNodes.map(vNode => vNode.actualNode));

  if (relatedNodes.length === 0 || isModalOpen()) {
    return true;
  }

  return relatedNodes.every(vNode => {
    const pointerEvents = vNode.getComputedStylePropertyValue('pointer-events');
    const width = parseInt(vNode.getComputedStylePropertyValue('width'));
    const height = parseInt(vNode.getComputedStylePropertyValue('height'));

    return (
      vNode.actualNode.onfocus ||
      ((width === 0 || height === 0) && pointerEvents === 'none') ||
      isHiddenFocusGuard(vNode)
    );
  })
    ? undefined
    : false;
}

export function isHiddenFocusGuard(vNode) {
  if (vNode.props.nodeName === 'area') {
    return false;
  }

  const hasContent =
    vNode.children.some(
      child => child.props.nodeType === 1 || child.props.nodeValue?.trim()
    ) ||
    labelVirtual(vNode) ||
    vNode.attr('title')?.trim() ||
    arialabelledbyText(vNode).trim() ||
    hasOwnGeneratedContent(vNode);
  if (hasContent) {
    return false;
  }

  const { width, height } = vNode.boundingClientRect;
  return width <= 1 || height <= 1 || !isVisibleOnScreen(vNode);
}

export default focusableNotTabbableEvaluate;
