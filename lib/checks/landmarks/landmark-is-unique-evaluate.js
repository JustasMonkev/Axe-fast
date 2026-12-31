import { arialabelledbyText, getRole, getRoleType } from '../../commons/aria';
import { isFocusable, isVisibleToScreenReaders } from '../../commons/dom';
import { accessibleTextVirtual, sanitize } from '../../commons/text';
import generatedText from '../../commons/text/generated-text';
import { hasWord } from '../../commons/text/subtree-text';
import cache from '../../core/base/cache';

const ignoredAttrs = /^(id|class|style|for|aria-labelledby|data-.*)$/;
const scriptHref = /^(#?$|javascript:)/i;
const nameAttrs = ['alt', 'aria-label', 'title'];
const letterOrNumber = /[\p{L}\p{N}]/u;
const embeddedContent = [
  'audio',
  'canvas',
  'embed',
  'iframe',
  'object',
  'video'
];

function landmarkIsUniqueEvaluate(node, options, virtualNode) {
  const role = getRole(node);
  let accessibleText = accessibleTextVirtual(virtualNode);
  accessibleText = accessibleText ? accessibleText.toLowerCase() : null;
  const data = { role: role, accessibleText: accessibleText };
  if (role === 'navigation' && accessibleText) {
    addContentHash(data, virtualNode);
  }
  this.data(data);
  this.relatedNodes([node]);

  return true;
}

function addContentHash(data, virtualNode) {
  const firstNavs = cache.get('landmark-is-unique-navs', () => new Map());
  const first = firstNavs.get(data.accessibleText);
  if (!first) {
    firstNavs.set(data.accessibleText, { data, virtualNode });
    return;
  }

  if (!('contentHash' in first.data)) {
    first.data.contentHash = getContentHash(first.virtualNode);
  }
  if (first.data.contentHash) {
    data.contentHash = getContentHash(virtualNode);
  }
}

function getContentHash(virtualNode) {
  const content = [[document.baseURI]];
  const cssInTreeOrder = new Map();
  if (
    !addContent(virtualNode, content, cssInTreeOrder) ||
    !content.some(([, isLink]) => isLink)
  ) {
    return null;
  }

  const cssText = generatedText(virtualNode, null, true, cssInTreeOrder);
  if (hasWord(cssText)) {
    content.push([...cssInTreeOrder.values()]);
  }

  const str = JSON.stringify(content);
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash * 31 + str.charCodeAt(i)) % 4294967291;
  }
  return hash.toString(36);
}

function addContent(vNode, content, cssInTreeOrder) {
  cssInTreeOrder.set(vNode, null);
  const isTextVisible =
    isVisibleToScreenReaders(vNode) &&
    vNode.getComputedStylePropertyValue('content-visibility') !== 'hidden';
  const valid = vNode.children.every(child => {
    const { nodeType, nodeName, nodeValue } = child.props;
    if (nodeType === 3) {
      const text = sanitize(nodeValue);
      if (text) {
        content.push([text, false, isTextVisible && letterOrNumber.test(text)]);
      }
      return true;
    }
    if (nodeType !== 1) {
      return true;
    }

    const role = getRole(child);
    const isLink =
      role === 'link' && !scriptHref.test(sanitize(child.attr('href')));
    const isControl = isFocusable(child) || getRoleType(role) === 'widget';
    if (embeddedContent.includes(nodeName) || (isControl && !isLink)) {
      return false;
    }

    const attrs = child.attrNames
      .filter(name => !ignoredAttrs.test(name))
      .map(name => [name, child.attr(name)]);
    const labelledbyText = arialabelledbyText(child);
    const isNamed =
      !!labelledbyText || nameAttrs.some(name => sanitize(child.attr(name)));
    const isVisible = isVisibleToScreenReaders(child);
    content.push([
      nodeName,
      isLink && isVisible,
      isNamed && isVisible,
      attrs,
      labelledbyText
    ]);
    return addContent(child, content, cssInTreeOrder);
  });
  content.push([]);
  return valid;
}

export default landmarkIsUniqueEvaluate;
