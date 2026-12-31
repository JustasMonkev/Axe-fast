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
const displaysIgnoringContentVisibility =
  /^(inline( list-item)?|contents|(inline-)?table|table-(?!cell).*|ruby.*)$/;
const silentCharacters = /(?!\s)[\p{Co}\p{Cc}\p{DI}]/gu;
const perceivableCharacter = /[^\s\p{Cc}\p{DI}]/u;
const singleCharacter = /^.\p{M}*$/su;
const contentFunction = /\w\(/;
const contentTokens = /"((?:[^"\\]|\\.)*)"|[()/]/g;
const cssEscapes = /\\(?:([0-9a-f]{1,6})\s?|(.))/gi;

export default function generatedText(
  virtualNode,
  ignoredNode,
  anyRole = false,
  byNode
) {
  if (
    !virtualNode.actualNode ||
    virtualNode.props.nodeType !== 1 ||
    !supportsPseudoElements()
  ) {
    return '';
  }
  return getText(virtualNode, ignoredNode, anyRole, byNode).replace(
    silentCharacters,
    ''
  );
}

export function hasOwnGeneratedContent({ actualNode }) {
  return (
    supportsPseudoElements() &&
    ['::before', '::after'].some(pseudo => {
      const style = window.getComputedStyle(actualNode, pseudo);
      return (
        isRendered(style) &&
        (contentFunction.test(style.content) ||
          perceivableCharacter.test(parseContent(style.content)))
      );
    })
  );
}

function supportsPseudoElements() {
  return window.CSS?.supports?.('selector(::before)');
}

function getText(vNode, ignoredNode, anyRole, byNode) {
  if (
    vNode.props.nodeType !== 1 ||
    !rendersPseudoElements(vNode) ||
    !(anyRole || namedFromContents(vNode))
  ) {
    return '';
  }

  const content = vNode.children
    .filter(child => child !== ignoredNode)
    .map(child => getText(child, ignoredNode, anyRole, byNode));
  const before = getPseudoText(vNode.actualNode, '::before');
  const after = getPseudoText(vNode.actualNode, '::after');
  if (byNode && (before || after)) {
    const sides = [before, after].map(text =>
      text.replace(silentCharacters, '')
    );
    if (sides.some(Boolean)) {
      byNode.set(vNode, sides);
    }
  }
  return [before, ...content, after].join('');
}

function rendersPseudoElements(vNode) {
  return (
    !noPseudoElements.includes(vNode.props.nodeName) &&
    !vNode.actualNode.ownerSVGElement &&
    isVisibleToScreenReaders(vNode) &&
    !hidesContent(property => vNode.getComputedStylePropertyValue(property)) &&
    ['normal', 'none'].includes(vNode.getComputedStylePropertyValue('content'))
  );
}

function getPseudoText(node, pseudo) {
  const style = window.getComputedStyle(node, pseudo);
  const text = parseContent(style.content);
  if (!text || !isRendered(style)) {
    return '';
  }

  const isSeparate = style.display !== 'inline' || singleCharacter.test(text);
  return isSeparate ? ` ${text} ` : text;
}

function isRendered(style) {
  return (
    style.display !== 'none' &&
    style.visibility === 'visible' &&
    !hidesContent(property => style.getPropertyValue(property))
  );
}

function hidesContent(getStyle) {
  return (
    getStyle('content-visibility') === 'hidden' &&
    !displaysIgnoringContentVisibility.test(getStyle('display'))
  );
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
