import { arialabelledbyText, getRole, getRoleType } from '../../commons/aria';
import { isFocusable, isVisibleToScreenReaders } from '../../commons/dom';
import { accessibleTextVirtual, sanitize } from '../../commons/text';
import cache from '../../core/base/cache';

const ignoredAttrs = /^(id|class|style|for|aria-labelledby|data-.*)$/;
const scriptHref = /^(#?$|javascript:)/i;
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
  if (
    !addContent(virtualNode, content) ||
    !content.some(([, isLink]) => isLink)
  ) {
    return null;
  }

  const str = JSON.stringify(content);
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash * 31 + str.charCodeAt(i)) % 4294967291;
  }
  return hash.toString(36);
}

function addContent(vNode, content) {
  return vNode.children.every(child => {
    const { nodeType, nodeName, nodeValue } = child.props;
    if (nodeType === 3) {
      const text = sanitize(nodeValue);
      if (text) {
        content.push([text]);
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
    const isVisible = isVisibleToScreenReaders(child);
    content.push([
      nodeName,
      isLink && isVisible,
      isVisible,
      child.getComputedStylePropertyValue('content-visibility'),
      attrs,
      arialabelledbyText(child)
    ]);
    return addContent(child, content);
  });
}

export default landmarkIsUniqueEvaluate;
