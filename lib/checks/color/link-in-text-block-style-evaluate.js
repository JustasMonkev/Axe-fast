import { getComposedParent, isVisibleOnScreen } from '../../commons/dom';
import { elementIsDistinct } from '../../commons/color';
import { hasVisibleBox } from '../../commons/color/element-is-distinct';
import { getRole } from '../../commons/aria';
import { removeUnicode } from '../../commons/text';
import { getNodeFromTree, querySelectorAllFilter } from '../../core/utils';

const blockLike = [
  'block',
  'list-item',
  'table',
  'flex',
  'grid',
  'inline-block'
];

const graphicSelector = 'img, svg, canvas, object, video, [role=img]';

export default function linkInTextBlockStyleEvaluate(node) {
  if (isBlock(node)) {
    return false;
  }

  let parentBlock = getComposedParent(node);
  while (parentBlock && parentBlock.nodeType === 1 && !isBlock(parentBlock)) {
    parentBlock = getComposedParent(parentBlock);
  }

  if (!parentBlock) {
    return undefined;
  }

  this.relatedNodes([parentBlock]);

  if (
    elementIsDistinct(node, parentBlock) ||
    hasDistinctWrapper(node, parentBlock) ||
    hasVisibleGraphic(node)
  ) {
    return true;
  }
  if (hasPseudoContent(node)) {
    this.data({ messageKey: 'pseudoContent' });
    return undefined;
  }
  return false;
}

function isBlock(elm) {
  const display = window.getComputedStyle(elm).getPropertyValue('display');
  return blockLike.indexOf(display) !== -1 || display.substr(0, 6) === 'table-';
}

function hasDistinctWrapper(node, parentBlock) {
  const blockStyle = window.getComputedStyle(parentBlock);
  let wrapper = getComposedParent(node);
  while (
    wrapper !== parentBlock &&
    !hasTextOutsideLinks(getNodeFromTree(wrapper))
  ) {
    const style = window.getComputedStyle(wrapper);
    const decoration = style.getPropertyValue('text-decoration-line');
    if (
      style.getPropertyValue('display') !== 'contents' &&
      (hasVisibleBox(style) ||
        (decoration !== 'none' &&
          decoration !== blockStyle.getPropertyValue('text-decoration-line')))
    ) {
      return true;
    }
    wrapper = getComposedParent(wrapper);
  }
  return false;
}

function hasTextOutsideLinks(vNode) {
  if (vNode.props.nodeType === 3) {
    const text = removeUnicode(vNode.props.nodeValue, { punctuations: true });
    return text.trim() !== '';
  }
  if (getRole(vNode) === 'link' || !isVisibleOnScreen(vNode)) {
    return false;
  }
  return vNode.children.some(hasTextOutsideLinks);
}

function hasVisibleGraphic(node) {
  const graphics = querySelectorAllFilter(
    getNodeFromTree(node),
    graphicSelector,
    vNode => {
      const { width, height } = vNode.boundingClientRect;
      return width > 1 && height > 1 && isVisibleOnScreen(vNode);
    }
  );
  return graphics.length > 0;
}

function hasPseudoContent(node) {
  for (const pseudo of ['before', 'after']) {
    const style = window.getComputedStyle(node, `:${pseudo}`);
    const content = style.getPropertyValue('content');
    if (content !== 'none') {
      return true;
    }
  }
  return false;
}
