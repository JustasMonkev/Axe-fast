import { arialabelledbyText, getRole } from '../../commons/aria';
import { accessibleTextVirtual, sanitize } from '../../commons/text';

const contentAttrs = [
  'href',
  'xlink:href',
  'src',
  'value',
  'alt',
  'title',
  'placeholder',
  'aria-label'
];

function landmarkIsUniqueEvaluate(node, options, virtualNode) {
  const role = getRole(node);
  let accessibleText = accessibleTextVirtual(virtualNode);
  accessibleText = accessibleText ? accessibleText.toLowerCase() : null;
  const data = { role: role, accessibleText: accessibleText };
  const contentHash = accessibleText && getContentHash(virtualNode);
  if (contentHash) {
    data.contentHash = contentHash;
  }
  this.data(data);
  this.relatedNodes([node]);

  return true;
}

function getContentHash(virtualNode) {
  const content = [document.baseURI];
  if (!addContent(virtualNode, content)) {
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
  let hasContent = false;
  for (const child of vNode.children) {
    const { nodeType, nodeName, nodeValue } = child.props;
    if (nodeType === 3) {
      const text = sanitize(nodeValue);
      if (text) {
        content.push(text);
        hasContent = true;
      }
    } else if (nodeType === 1) {
      const values = contentAttrs.map(attr => child.attr(attr));
      content.push(
        nodeName,
        ...['role', 'type', 'name', 'action'].map(attr => child.attr(attr)),
        ...values,
        arialabelledbyText(child)
      );
      const childHasContent = addContent(child, content);
      hasContent = hasContent || childHasContent || values.some(Boolean);
    }
  }
  return hasContent;
}

export default landmarkIsUniqueEvaluate;
