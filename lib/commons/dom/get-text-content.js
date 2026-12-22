const hiddenTextSelector = 'style, script, noscript, template';

export default function getTextContent(node) {
  if (node.nodeType !== 1) {
    return [3, 4].includes(node.nodeType) ? node.nodeValue : '';
  }
  if (node.matches(hiddenTextSelector)) {
    return '';
  }
  if (!node.querySelector(hiddenTextSelector)) {
    return node.textContent;
  }
  return Array.from(node.childNodes, getTextContent).join('');
}
