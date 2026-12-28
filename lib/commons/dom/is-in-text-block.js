import getComposedParent from './get-composed-parent';
import getTextContent from './get-text-content';
import sanitize from '../text/sanitize';
import { memoizeDuringRun } from '../../core/utils/memoize';
import { getNodeFromTree, nodeLookup } from '../../core/utils';
import getRoleType from '../aria/get-role-type';
import isVisibleOnScreen from './is-visible-on-screen';
import { getNodeName, getNodeType } from '../../core/utils/native-props';

const blockLike = ['block', 'list-item', 'table', 'flex', 'grid'];

const inlineBlockLike = ['inline-block', 'inline-flex', 'inline-grid'];

/**
 * Determines if an element is within a text block
 * With `noLengthCompare` true, will return if there is any non-space text outside
 * widgets. When false, compares the length of non-widget text to widget text
 *
 * @param  {Element} node [description]
 * @param  {Object} options Optional
 * @property {Bool} noLengthCompare
 * @property {Bool} includeInlineBlock
 * @return {Boolean}      [description]
 */
function isInTextBlock(
  node,
  { noLengthCompare, includeInlineBlock = false } = {}
) {
  const { vNode, domNode } = nodeLookup(node);
  if (isBlock(domNode) || (!includeInlineBlock && isInlineBlockLike(vNode))) {
    // Ignore if the element is a block
    return false;
  }

  // Find all the text part of the parent block not in a link, and all the text in a link
  const { lines, lastLine } = getLines(getBlockParent(domNode));
  const line = lines.get(domNode) ?? lastLine;
  if (line.error) {
    throw line.error;
  }

  line.parentLength ??= sanitize(line.parentText).length;
  if (noLengthCompare) {
    return line.parentLength !== 0;
  }

  line.widgetLength ??= sanitize(line.widgetText).length;
  return line.parentLength > line.widgetLength;
}

export default isInTextBlock;

const getLines = memoizeDuringRun(function getLinesMemoized(blockVNode) {
  const lines = new Map();
  let line = { parentText: '', widgetText: '' };
  // We want to ignore hidden text, and if br / hr is used, only use the section of the parent

  try {
    walkDomNode(blockVNode, currNode => {
      if (currNode === blockVNode.actualNode) {
        return true;
      }

      if (currNode.nodeType === 3) {
        line.parentText += currNode.nodeValue;
      }
      if (getNodeType(currNode) !== 1) {
        return;
      }

      lines.set(currNode, line);
      const nodeName = getNodeName(currNode).toUpperCase();
      const nodeIsBlock = isBlock(currNode);
      if (nodeIsBlock || ['BR', 'HR'].includes(nodeName)) {
        line = { parentText: '', widgetText: '' };
      }

      if (nodeIsBlock || !isVisibleOnScreen(currNode)) {
        return false;
      } else if (getRoleType(currNode) === 'widget') {
        const { vNode } = nodeLookup(currNode);
        const isInline = !isAtomicInline(vNode);
        if (isInline && hasEdgeLineBreak(vNode, 'start')) {
          line = { parentText: '', widgetText: '' };
          lines.set(currNode, line);
        }
        line.widgetText += getTextContent(currNode);
        if (isInline && hasEdgeLineBreak(vNode, 'end')) {
          line = { parentText: '', widgetText: '' };
        }
        return false;
      }
    });
  } catch (error) {
    line.error = error;
  }

  return { lines, lastLine: line };
});

function isBlock(node) {
  const { vNode } = nodeLookup(node);
  const display = vNode.getComputedStylePropertyValue('display');
  return blockLike.includes(display) || display.substr(0, 6) === 'table-';
}

function isInlineBlockLike(vNode) {
  const display = vNode.getComputedStylePropertyValue('display');
  return inlineBlockLike.includes(display);
}

function hasEdgeLineBreak(vNode, edge) {
  const children =
    edge === 'start' ? vNode.children : [...vNode.children].reverse();

  for (const child of children) {
    const { nodeType, nodeName, nodeValue } = child.props;
    if (nodeType === 3 && sanitize(nodeValue)) {
      return false;
    }
    if (nodeType !== 1 || isOutOfFlow(child)) {
      continue;
    }
    if (['br', 'hr'].includes(nodeName)) {
      return true;
    }

    if (!isAtomicInline(child)) {
      const result = hasEdgeLineBreak(child, edge);
      if (result !== undefined) {
        return result;
      }
    }
    if (child.boundingClientRect.width > 0) {
      return false;
    }
  }
}

function isAtomicInline(vNode) {
  return vNode.getComputedStylePropertyValue('display').includes('inline-');
}

function isOutOfFlow(vNode) {
  return (
    vNode.getComputedStylePropertyValue('display') === 'none' ||
    vNode.getComputedStylePropertyValue('float') !== 'none' ||
    ['absolute', 'fixed'].includes(
      vNode.getComputedStylePropertyValue('position')
    )
  );
}

function walkDomNode(node, functor) {
  if (functor(node.actualNode) !== false) {
    node.children.forEach(child => walkDomNode(child, functor));
  }
}

function getBlockParent(node) {
  // Find the closest parent
  let parentBlock = getComposedParent(node);
  while (parentBlock && !isBlock(parentBlock)) {
    parentBlock = getComposedParent(parentBlock);
  }

  return getNodeFromTree(parentBlock);
}
