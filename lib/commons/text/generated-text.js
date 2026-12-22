import namedFromContents from '../aria/named-from-contents';
import isVisibleToScreenReaders from '../dom/is-visible-to-screenreader';
import getElementsByContentType from '../standards/get-elements-by-content-type';

const noPseudoElements = getElementsByContentType('embedded').concat([
  'br',
  'wbr',
  'input',
  'select',
  'textarea'
]);
const privateUse = /[\uE000-\uF8FF\u{F0000}-\u{10FFFF}]/gu;
const contentTokens = /"((?:[^"\\]|\\.)*)"|[()/]/g;
const cssEscapes = /\\(?:([0-9a-f]{1,6})\s?|(.))/gi;

/**
 * Get the text CSS adds with ::before and ::after to an element and its
 * content. Icon font characters are left out.
 *
 * @param {VirtualNode} virtualNode
 * @param {VirtualNode} [ignoredNode] descendant to skip
 * @return {String}
 */
export default function generatedText(virtualNode, ignoredNode) {
  if (
    !virtualNode.actualNode ||
    virtualNode.props.nodeType !== 1 ||
    !window.CSS?.supports?.('selector(::before)')
  ) {
    return '';
  }
  return getText(virtualNode, ignoredNode).replace(privateUse, '');
}

function getText(vNode, ignoredNode) {
  if (vNode.props.nodeType !== 1 || !rendersPseudoElements(vNode)) {
    return '';
  }

  const content = vNode.children
    .filter(child => child !== ignoredNode)
    .map(child => getText(child, ignoredNode));
  return [
    getPseudoText(vNode.actualNode, '::before'),
    ...content,
    getPseudoText(vNode.actualNode, '::after')
  ].join('');
}

function rendersPseudoElements(vNode) {
  return (
    !noPseudoElements.includes(vNode.props.nodeName) &&
    !vNode.actualNode.ownerSVGElement &&
    namedFromContents(vNode) &&
    isVisibleToScreenReaders(vNode) &&
    vNode.getComputedStylePropertyValue('content-visibility') !== 'hidden' &&
    ['normal', 'none'].includes(vNode.getComputedStylePropertyValue('content'))
  );
}

function getPseudoText(node, pseudo) {
  const style = window.getComputedStyle(node, pseudo);
  if (style.display === 'none' || style.visibility !== 'visible') {
    return '';
  }

  const text = parseContent(style.content);
  return text && style.display !== 'inline' ? ` ${text} ` : text;
}

function parseContent(content) {
  let text = '';
  let depth = 0;
  for (const [token, string] of content.matchAll(contentTokens)) {
    if (token === '(') {
      depth++;
    } else if (token === ')') {
      depth--;
    } else if (!depth) {
      text = token === '/' ? '' : text + string;
    }
  }
  return text.replace(cssEscapes, (_, hex, char) =>
    hex ? String.fromCodePoint(parseInt(hex, 16)) : char
  );
}
