import { getComposedParent } from '../../commons/dom';
import { hasChildTextNodes } from '../../commons/dom/has-content-virtual';
import hasTextOutsideLinks from '../../commons/dom/has-text-outside-links';
import { getNodeFromTree } from '../../core/utils';
import memoize from '../../core/utils/memoize';
import {
  getForegroundColor,
  getBackgroundColor,
  incompleteData
} from '../../commons/color';
import { getNodeType } from '../../core/utils/native-props';

function getContrast(color1, color2) {
  const c1lum = color1.getRelativeLuminance();
  const c2lum = color2.getRelativeLuminance();
  return (Math.max(c1lum, c2lum) + 0.05) / (Math.min(c1lum, c2lum) + 0.05);
}

function isSameColor(color1, color2) {
  return (
    color1.red === color2.red &&
    color1.green === color2.green &&
    color1.blue === color2.blue &&
    color1.alpha === color2.alpha
  );
}

const blockLike = [
  'block',
  'list-item',
  'table',
  'flex',
  'grid',
  'inline-block'
];
function isBlock(elm) {
  const display = window.getComputedStyle(elm).getPropertyValue('display');
  return blockLike.indexOf(display) !== -1 || display.substr(0, 6) === 'table-';
}

function getTextParent(block, link) {
  const path = [];
  let vNode = getNodeFromTree(link);
  while (vNode && vNode.actualNode !== block) {
    path.unshift(vNode);
    vNode = vNode.parent;
  }

  let parent = vNode;
  for (const child of path) {
    if (!parent) {
      break;
    }
    if (hasChildTextNodes(parent)) {
      return getElementsWithText(parent).every(elm => elm === child) &&
        getBackgroundColor(parent.actualNode)
        ? parent.actualNode
        : block;
    }
    if (
      child.actualNode === link ||
      parent.children.some(
        sibling => sibling !== child && sibling.props.nodeType === 1
      ) ||
      child.getComputedStylePropertyValue('display') !== 'inline'
    ) {
      break;
    }
    parent = child;
  }
  return block;
}

const getElementsWithText = memoize(
  function getElementsWithTextMemoized(vNode) {
    return vNode.children.filter(
      child => child.props.nodeType === 1 && hasTextOutsideLinks(child)
    );
  }
);

function linkInTextBlockEvaluate(node, options) {
  const { requiredContrastRatio, allowSameColor } = options;

  if (isBlock(node)) {
    return false;
  }

  let parentBlock = getComposedParent(node);
  while (
    parentBlock &&
    getNodeType(parentBlock) === 1 &&
    !isBlock(parentBlock)
  ) {
    parentBlock = getComposedParent(parentBlock);
  }

  if (!parentBlock) {
    return undefined;
  }

  this.relatedNodes([parentBlock]);

  // Capture colors
  const textParent = getTextParent(parentBlock, node);
  const nodeColor = getForegroundColor(node);
  const parentColor = getForegroundColor(textParent);
  const nodeBackgroundColor = getBackgroundColor(node);
  const parentBackgroundColor = getBackgroundColor(textParent);

  // Compute contrasts, giving preference to foreground color and doing as little work as possible
  let textContrast =
    nodeColor && parentColor ? getContrast(nodeColor, parentColor) : undefined;
  if (textContrast) {
    textContrast = Math.floor(textContrast * 100) / 100;
  }

  if (textContrast && textContrast >= requiredContrastRatio) {
    return true;
  }

  let backgroundContrast =
    nodeBackgroundColor && parentBackgroundColor
      ? getContrast(nodeBackgroundColor, parentBackgroundColor)
      : undefined;

  if (backgroundContrast) {
    backgroundContrast = Math.floor(backgroundContrast * 100) / 100;
  }

  if (backgroundContrast && backgroundContrast >= requiredContrastRatio) {
    return true;
  }

  // Report incomplete instead of failure if we're not sure
  if (!backgroundContrast) {
    const reason = incompleteData.get('bgColor') ?? 'bgContrast';
    this.data({
      messageKey: reason
    });
    incompleteData.clear();
    return undefined;
  }

  if (!textContrast) {
    return undefined;
  }

  const isSameTextColor = isSameColor(nodeColor, parentColor);
  const isSameBgColor = isSameColor(nodeBackgroundColor, parentBackgroundColor);

  if (allowSameColor && isSameTextColor && isSameBgColor) {
    return true;
  }

  // Report bgContrast only if the background changes but text color stays the same
  if (isSameTextColor && !isSameBgColor) {
    this.data({
      messageKey: 'bgContrast',
      contrastRatio: backgroundContrast,
      requiredContrastRatio,
      nodeBackgroundColor: nodeBackgroundColor
        ? nodeBackgroundColor.toHexString()
        : undefined,
      parentBackgroundColor: parentBackgroundColor
        ? parentBackgroundColor.toHexString()
        : undefined
    });
    return false;
  }

  this.data({
    messageKey: 'fgContrast',
    contrastRatio: textContrast,
    requiredContrastRatio,
    nodeColor: nodeColor ? nodeColor.toHexString() : undefined,
    parentColor: parentColor ? parentColor.toHexString() : undefined
  });
  return false;
}

export default linkInTextBlockEvaluate;
