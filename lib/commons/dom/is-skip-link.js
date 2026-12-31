import cache from '../../core/base/cache';
import queryDom from './query-dom';
import isCurrentPageLink from './is-current-page-link';

/**
 * Determines if element is a skip link.
 *
 * Define a skip link as any anchor element whose resolved href
 * resolves to the current page and uses a fragment identifier (#)
 * and which precedes the first anchor element whose resolved href
 * does not resolve to the current page or that doesn't use a
 * fragment identifier.
 * @method isSkipLink
 * @memberof axe.commons.dom
 * @instance
 * @param  {Element} element
 * @return {Boolean}
 */
export default function isSkipLink(element) {
  if (!element.href) {
    return false;
  }

  const firstPageLink = cache.get('firstPageLink', generateFirstPageLink);

  if (!firstPageLink) {
    return true;
  }

  return (
    element.compareDocumentPosition(firstPageLink.actualNode) ===
    element.DOCUMENT_POSITION_FOLLOWING
  );
}

function generateFirstPageLink() {
  const firstPageLink = window.location.origin
    ? queryDom(axe._tree, 'a[href]').find(
        link => !isScriptLink(link) && !isCurrentPageLink(link.actualNode)
      )
    : queryDom(
        // TODO: es-module-_tree
        axe._tree,
        'a:not([href^="#"]):not([href^="/#"])'
      ).find(link => !isScriptLink(link));

  // null will signify no first page link
  return firstPageLink || null;
}

function isScriptLink(link) {
  return /^[\x00-\x20]*javascript:/i.test(link.attr('href'));
}
