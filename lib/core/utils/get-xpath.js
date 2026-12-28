import escapeSelector from './escape-selector';
import {
  callNative,
  getNodeName,
  getNodeType,
  getRelative
} from './native-props';

function generateXpath(node, known) {
  let xpath = known?.xpaths.get(node);
  if (xpath === undefined) {
    xpath = createXpath(node, known);
    known?.xpaths.set(node, xpath);
  }
  return xpath;
}

// Robust is intended to allow xpaths to be robust to changes in the HTML structure of the page
// This means always use the id when present
// Non robust means always use the count (i.e. the exact position of the element)
// Ironically this is a bit of a misnomer because in very, very dynamic pages (e.g. where ids are generated on the fly)
// the non-ribust Xpaths will work whereas the robust ones will not work
function createXpath(node, known) {
  if (getNodeType(node) !== 1) {
    return getParentXpath(node, known);
  }

  const str = getNodeName(node).toLowerCase();
  // add the id and the count so we can construct robust versions of the xpath
  const id = node.getAttribute && callNative(node, 'getAttribute', 'id');
  if (id && isUniqueId(getRelative(node, 'ownerDocument'), id, known)) {
    return `//${str}[@id='${id}']`;
  }
  const count = getSameNameCount(node, known);
  return (
    getParentXpath(node, known) + `/${str}` + (count > 1 ? `[${count}]` : '')
  );
}

function getParentXpath(node, known) {
  const parentNode = getRelative(node, 'parentNode');
  return parentNode && parentNode !== node
    ? generateXpath(parentNode, known)
    : '';
}

function isUniqueId(doc, id, known) {
  if (known && !known.uniqueIds.has(doc)) {
    known.uniqueIds.set(doc, new Map());
  }
  const uniqueIds = known?.uniqueIds.get(doc);
  let isUnique = uniqueIds?.get(id);
  if (isUnique === undefined) {
    isUnique = doc.querySelectorAll('#' + escapeSelector(id)).length === 1;
    uniqueIds?.set(id, isUnique);
  }
  return isUnique;
}

function getSameNameCount(node, known) {
  const nodeName = getNodeName(node);
  const uncounted = [];
  let count = 0;
  for (let sibling = node; sibling; sibling = sibling.previousSibling) {
    if (getNodeType(sibling) === 1 && getNodeName(sibling) === nodeName) {
      const knownCount = known?.counts.get(sibling);
      if (knownCount) {
        count = knownCount;
        break;
      }
      uncounted.push(sibling);
    }
  }
  uncounted.reverse().forEach(sibling => {
    count++;
    known?.counts.set(sibling, count);
  });
  return count;
}

/**
 * Gets the XPath of a node
 * @param {Node} node The node to get the XPath for
 * @param {Object} [options]
 * @param {{xpaths: Map, uniqueIds: Map, counts: Map}} [options.known] Answers that are already known
 * @returns {String}
 */
function getXpath(node, options) {
  if (!node) {
    return '';
  }
  if (node.nodeType === 9) {
    // special case for when we are called and give the document itself as the starting node
    return '/html';
  }
  return generateXpath(node, options?.known);
}

export default getXpath;
