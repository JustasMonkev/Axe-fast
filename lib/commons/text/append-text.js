import isHiddenForEveryone from '../dom/is-hidden-for-everyone';
import getElementsByContentType from '../standards/get-elements-by-content-type';

const blockLike = [
  'block',
  'list-item',
  'table',
  'flex',
  'grid',
  'inline-block'
];

const phrasingElements = getElementsByContentType('phrasing').concat(['#text']);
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
    ['br', 'hr'].includes(vNode.props.nodeName) &&
    (includeHidden || !isHiddenForEveryone(vNode, { isAncestor: true }))
  );
}

function shouldAppendSpace(vNode) {
  return (
    isBlockLike(vNode) ||
    (!phrasingElements.includes(vNode.props.nodeName) && !isInline(vNode))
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
