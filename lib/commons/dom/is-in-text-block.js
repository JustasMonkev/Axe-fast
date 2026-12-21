import getComposedParent from './get-composed-parent';
import sanitize from '../text/sanitize';
import memoize from '../../core/utils/memoize';
import { getNodeFromTree, nodeLookup } from '../../core/utils';
import getRoleType from '../aria/get-role-type';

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

  const parentText = sanitize(line.parentText);
  if (noLengthCompare) {
    return parentText.length !== 0;
  }

  const widgetText = sanitize(line.widgetText);
  return parentText.length > widgetText.length;
}

export default isInTextBlock;

/**
 * Collect the text of each line of a block. Blocks, br and hr elements end a
 * line. The block is walked once, instead of once for every element in it.
 *
 * @param  {VirtualNode} blockVNode
 * @return {Object} lines: Map of visited elements and the line they are on
 */
const getLines = memoize(
  function getLinesMemoized(blockVNode) {
    const lines = new Map();
    let line = { parentText: '', widgetText: '' };

    // We want to ignore hidden text, and if br / hr is used, only use the section of the parent
    // that has the link we're looking at
    try {
      walkDomNode(blockVNode, currNode => {
        if (currNode === blockVNode.actualNode) {
          return true; // Skip the element itself
        }

        if (currNode.nodeType === 3) {
          // Add the text to the parent
          line.parentText += currNode.nodeValue;
        }
        // Ignore any node that's not an element (or text as above)
        if (currNode.nodeType !== 1) {
          return;
        }

        lines.set(currNode, line);
        const nodeName = (currNode.nodeName || '').toUpperCase();
        const nodeIsBlock = isBlock(currNode);
        // BR and HR elements break the line
        if (nodeIsBlock || ['BR', 'HR'].includes(nodeName)) {
          line = { parentText: '', widgetText: '' };
        }

        // Don't walk nodes with content not displayed on screen.
        if (
          nodeIsBlock ||
          currNode.style.display === 'none' ||
          currNode.style.overflow === 'hidden' ||
          !['', null, 'none'].includes(currNode.style.float) ||
          !['', null, 'relative'].includes(currNode.style.position)
        ) {
          return false;

          // Don't walk widgets, we're only interested in what's not in them.
        } else if (getRoleType(currNode) === 'widget') {
          // Grab all the text from this element, but don't walk down it's children
          line.widgetText += currNode.textContent;
          return false;
        }
      });
    } catch (error) {
      // only elements on the line that could not be read are affected
      line.error = error;
    }

    return { lines, lastLine: line };
  },
  { primitive: true }
);

function isBlock(node) {
  const { vNode } = nodeLookup(node);
  const display = vNode.getComputedStylePropertyValue('display');
  return blockLike.includes(display) || display.substr(0, 6) === 'table-';
}

function isInlineBlockLike(vNode) {
  const display = vNode.getComputedStylePropertyValue('display');
  return inlineBlockLike.includes(display);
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
