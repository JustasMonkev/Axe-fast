import isXHTML from './is-xhtml';
import { getAttrValue } from './get-selector/precompute';
import { callNative, getNodeName, getNodeType } from './native-props';

/**
 * Gets the truncated HTML source of an element, or nodeValue for non-element nodes
 * @param  {Node}   node the DOM node (element, text, comment, etc.)
 * @param  {Object} options truncation options
 * @param  {Number} [options.maxLength=300] maximum length of the output
 * @param  {Number} [options.attrLimit=20] maximum length for attribute names and values
 * @returns {String} The outerHTML, truncated representation, or nodeValue for non-elements
 */
export default function getElementSource(
  node,
  { maxLength = 300, attrLimit = 20 } = {}
) {
  if (!node) {
    return '';
  }
  // non-element nodes
  if (getNodeType(node) !== 1) {
    const value = node.nodeValue ?? '';
    return truncate(value, maxLength);
  }

  const deepStr = isLongerThan(node, maxLength) ? null : getOuterHtml(node);
  if (deepStr === null || deepStr.length > maxLength) {
    return getTruncatedElementSource(node, { maxLength, attrLimit });
  }

  return deepStr;
}

const childlessTags =
  /^(template|area|base|basefont|bgsound|br|col|embed|frame|hr|img|input|keygen|link|meta|param|source|track|wbr)$/i;

export function hidesChildNodes(element) {
  return childlessTags.test(element.localName);
}

export function createWalker(root, whatToShow) {
  const doc = document ?? root.ownerDocument;
  const createTreeWalker =
    window?.Document?.prototype?.createTreeWalker ?? doc.createTreeWalker;
  return createTreeWalker.call(doc, root, whatToShow);
}

function isLongerThan(element, maxLength) {
  const { _elmToIdx, _sourceLengths } = axe._selectorData ?? {};
  const knownLength = _sourceLengths?.[_elmToIdx.get(element)];
  if (knownLength !== undefined && knownLength <= maxLength) {
    return false;
  }

  const walker = createWalker(element);
  let length = 0;
  for (let node = element; node; node = walker.nextNode()) {
    if (getNodeType(node) !== 1) {
      length += node.nodeValue?.length ?? 0;
    } else if (hidesChildNodes(node) && node.hasChildNodes()) {
      return false;
    } else {
      length += node.localName.length + 2;
    }
    if (length > maxLength) {
      return true;
    }
  }
  return false;
}

/**
 * Gets the outerHTML of an element, using XMLSerializer as fallback for SVG/MathML
 * @param  {Element} element the DOM element
 * @returns {String} The serialized HTML or empty string
 */
function getOuterHtml(element) {
  let source = element.outerHTML;
  if (!source && typeof window?.XMLSerializer === 'function') {
    source = new window.XMLSerializer().serializeToString(element);
  }
  return source || '';
}

/**
 * Builds a truncated HTML representation of an element when outerHTML exceeds maxLength.
 * Note: attribute order may differ from the original source as node.attributes order is not guaranteed.
 * @param  {Element} elm the DOM element
 * @param  {Object} options truncation options
 * @param  {Number} options.maxLength maximum length of the output
 * @param  {Number} options.attrLimit maximum length for attribute names and values
 * @returns {String} Truncated opening tag (e.g. '<div id="foo" ...>')
 */
function getTruncatedElementSource(elm, { maxLength, attrLimit }) {
  const nodeName = isXHTML(elm.ownerDocument || document)
    ? getNodeName(elm)
    : getNodeName(elm).toLowerCase();

  // Get the attributes, and work out their rendered length
  const names = callNative(elm, 'getAttributeNames');
  const values = names.map((_, i) => getAttrValue(elm, names, i));
  const attrsLength = names.reduce((acc, name, i) => {
    // 4 = space before name + equals sign + opening quote + closing quote
    return acc + name.length + values[i].length + 4;
  }, 0);

  // 2 = opening "<" + space before first attribute
  const isTooLong = 2 + nodeName.length + attrsLength > maxLength;

  let source = `<${nodeName}`;
  let tagEnd = '>';
  const truncateEnd = ' ...>';
  // Must check every attribute: an attr that doesn't fit may be followed by one that does
  for (let i = 0; i < names.length; i++) {
    const name = isTooLong ? truncate(names[i], attrLimit) : names[i];
    const value = isTooLong ? truncate(values[i], attrLimit) : values[i];
    const attrStr = ` ${name}="${value}"`;
    if (source.length + attrStr.length > maxLength - truncateEnd.length) {
      tagEnd = truncateEnd;
      continue;
    }
    source += attrStr;
  }

  return source + tagEnd;
}

/**
 * Truncates a string to max length, appending '...' when truncated
 * @param  {String} str the string to truncate
 * @param  {Number} attrLimit maximum length before truncation
 * @returns {String} The original string or truncated version with '...' suffix
 */
function truncate(str, attrLimit) {
  return str.length <= attrLimit ? str : str.substring(0, attrLimit) + '...';
}
