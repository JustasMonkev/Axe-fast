import isHiddenForEveryone from '../dom/is-hidden-for-everyone';
import { detailsHidden, displayHidden } from '../dom/visibility-methods';
import getElementsByContentType from '../standards/get-elements-by-content-type';

const blockLike = [
  'block',
  'list-item',
  'table',
  'flex',
  'grid',
  'inline-block'
];

const phrasingElements = new Set([
  ...getElementsByContentType('phrasing'),
  '#text'
]);
const embeddedElements = getElementsByContentType('embedded');

export default function appendText(text, textToAppend, vNode, context) {
  if (
    isSeparator(vNode, context) ||
    (textToAppend && shouldAppendSpace(vNode))
  ) {
    if (textToAppend[0] !== ' ') {
      textToAppend += ' ';
    }
    if (text && text[text.length - 1] !== ' ') {
      textToAppend = ' ' + textToAppend;
    }
  }

  return text + textToAppend;
}

function isSeparator(vNode, { includeHidden } = {}) {
  return (
    (vNode.props.nodeName === 'br' || vNode.props.nodeName === 'hr') &&
    (includeHidden || isDisplayed(vNode))
  );
}

function isDisplayed(vNode) {
  const { actualNode, parent } = vNode;
  return (
    !actualNode ||
    !(
      displayHidden(vNode) ||
      detailsHidden(vNode) ||
      (parent && isHiddenForEveryone(parent, { isAncestor: true }))
    )
  );
}

function shouldAppendSpace(vNode) {
  return (
    isBlockLike(vNode) ||
    (!phrasingElements.has(vNode.props.nodeName) && !isInline(vNode))
  );
}

function isBlockLike(vNode) {
  if (!vNode.actualNode || vNode.props.nodeType !== 1) {
    return false;
  }

  const display = vNode.getComputedStylePropertyValue('display');
  return blockLike.includes(display) || display.substr(0, 6) === 'table-';
}

function isInline(vNode) {
  if (
    !vNode.actualNode ||
    vNode.props.nodeType !== 1 ||
    embeddedElements.includes(vNode.props.nodeName)
  ) {
    return false;
  }

  return vNode.getComputedStylePropertyValue('display') === 'inline';
}
