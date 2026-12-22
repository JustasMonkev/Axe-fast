import getNodeAttributes from './get-node-attributes';
import isXHTML from './is-xhtml';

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
  if (node.nodeType !== 1) {
    const value = node.nodeValue ?? '';
    return truncate(value, maxLength);
  }

  // Only serialize elements that may be short enough
  const deepStr = isLongerThan(node, maxLength) ? null : getOuterHtml(node);
  if (deepStr === null || deepStr.length > maxLength) {
    return getTruncatedElementSource(node, { maxLength, attrLimit });
  }

  return deepStr;
}

// Elements whose child nodes are left out of the HTML of the element
const hidesChildNodes =
  /^(template|area|base|basefont|bgsound|br|col|embed|frame|hr|img|input|keygen|link|meta|param|source|track|wbr)$/i;

/**
 * Whether the HTML of an element is certain to be longer than maxLength. Adds up
 * the least each node contributes, and stops at the first node that exceeds it.
 * @param  {Element} element the DOM element
 * @param  {Number} maxLength
 * @returns {Boolean} false if not certain
 */
function isLongerThan(element, maxLength) {
  // from the prototype, as `document` can have an image named "createTreeWalker"
  const { createTreeWalker } = window.Document.prototype;
  const walker = createTreeWalker.call(document, element);
  let length = 0;
  for (let node = element; node; node = walker.nextNode()) {
    if (node.nodeType !== 1) {
      // null for a form that has an input named "nodeType"
      length += node.nodeValue?.length ?? 0;
    } else if (hidesChildNodes.test(node.localName) && node.hasChildNodes()) {
      return false;
    } else {
      // 2 = opening "<" + closing ">"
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
  if (!source && typeof window.XMLSerializer === 'function') {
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
    ? elm.nodeName
    : elm.nodeName.toLowerCase();

  // Get a mutable attribute map, and work out their rendered length
  const nodeAttrs = Array.from(getNodeAttributes(elm)).map(
    ({ name, value }) => ({ name, value })
  );
  const attrsLength = nodeAttrs.reduce((acc, { name, value }) => {
    // 4 = space before name + equals sign + opening quote + closing quote
    return acc + name.length + value.length + 4;
  }, 0);

  // 2 = opening "<" + space before first attribute
  if (2 + nodeName.length + attrsLength > maxLength) {
    nodeAttrs.forEach(attr => {
      attr.name = truncate(attr.name, attrLimit);
      attr.value = truncate(attr.value, attrLimit);
    });
  }

  let source = `<${nodeName}`;
  let tagEnd = '>';
  const truncateEnd = ' ...>';
  // Must check every attribute: an attr that doesn't fit may be followed by one that does
  for (const attr of nodeAttrs) {
    const attrStr = ` ${attr.name}="${attr.value}"`;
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
