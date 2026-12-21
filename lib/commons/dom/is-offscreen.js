import getComposedParent from './get-composed-parent';
import getScrollOffset from './get-scroll-offset';
import getViewportSize from './get-viewport-size';
import cache from '../../core/base/cache';
import { nodeLookup } from '../../core/utils';
import isFixedPosition from './is-fixed-position';

function noParentScrolled(element, offset) {
  element = getComposedParent(element);
  while (element && element.nodeName.toLowerCase() !== 'html') {
    if (element.scrollTop) {
      offset += element.scrollTop;
      if (offset >= 0) {
        return false;
      }
    }
    element = getComposedParent(element);
  }
  return true;
}

function getDocumentDirection() {
  return window
    .getComputedStyle(document.body || document.documentElement)
    .getPropertyValue('direction');
}

/**
 * Determines if element is off screen
 * @method isOffscreen
 * @memberof axe.commons.dom
 * @instance
 * @param  {Element} element
 * @param {Object} [options]
 * @param {Boolean} [options.isAncestor] If this function is being called on an ancestor of the target node
 * @return {Boolean|undefined}
 */
function isOffscreen(element, { isAncestor } = {}) {
  if (isAncestor) {
    return false;
  }

  const { domNode } = nodeLookup(element);
  if (!domNode) {
    return undefined;
  }

  const isFixed = isFixedPosition(element);
  // virtual nodes are measured once per run
  const isVirtual = element !== domNode;
  const rect = isVirtual
    ? element.boundingClientRect
    : domNode.getBoundingClientRect();
  let offset = { left: 0, top: 0 };
  if (!isFixed) {
    offset = isVirtual
      ? cache.get('documentScrollOffset', () => getScrollOffset(document))
      : getScrollOffset(document);
  }
  const coords = {
    top: rect.top + offset.top,
    right: rect.right + offset.left,
    bottom: rect.bottom + offset.top,
    left: rect.left + offset.left
  };

  // Consider 0 height/ width elements at origin visible
  if (coords.top === 0 && coords.bottom === 0) {
    return false;
  }
  if (coords.left === 0 && coords.right === 0) {
    return false;
  }

  if (
    coords.bottom <= 0 &&
    (noParentScrolled(domNode, coords.bottom) ||
      window.getComputedStyle(domNode).position === 'absolute')
  ) {
    return true;
  }

  const viewportSize = getViewportSize(window);
  if (isFixed && coords.top >= viewportSize.height) {
    return true; // Positioned below the viewport
  }

  if (
    coords.left >= viewportSize.width &&
    coords.left >= document.documentElement.scrollWidth &&
    (isFixed || getDocumentDirection() === 'rtl')
  ) {
    return true; // Positioned right of the viewport, preventing right scrolling
  }

  if (coords.right <= 0 && (isFixed || getDocumentDirection() === 'ltr')) {
    return true; // Positioned left of the viewport, preventing left scrolling
  }

  return false;
}

export default isOffscreen;
