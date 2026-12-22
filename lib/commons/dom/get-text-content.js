const hiddenTextSelector = 'style, script, noscript, template';
const hiddenTextNames = /^(style|script|noscript|template)$/;

export default function getTextContent(node) {
  if (hiddenTextNames.test(node.localName)) {
    return '';
  }
  const querySelector =
    window.Element?.prototype?.querySelector ?? node.querySelector;
  if (!querySelector.call(node, hiddenTextSelector)) {
    return node.textContent;
  }

  const createTreeWalker =
    window.Document?.prototype?.createTreeWalker ?? document.createTreeWalker;
  const walker = createTreeWalker.call(document, node, undefined, filterText);
  let text = '';
  while (walker.nextNode()) {
    text += walker.currentNode.nodeValue;
  }
  return text;
}

function filterText({ localName, nodeType }) {
  const { FILTER_ACCEPT, FILTER_REJECT, FILTER_SKIP } = window.NodeFilter;
  if (hiddenTextNames.test(localName)) {
    return FILTER_REJECT;
  }
  return [3, 4].includes(nodeType) ? FILTER_ACCEPT : FILTER_SKIP;
}
