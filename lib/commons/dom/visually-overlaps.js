/**
 * Checks whether a parent element visually overlaps a rectangle, either directly or via scrolling.
 * @method visuallyOverlaps
 * @memberof axe.commons.dom
 * @instance
 * @param {DOMRect} rect
 * @param {Element} parent
 * @return {boolean} True if rect is visually contained within parent
 */
function visuallyOverlaps(rect, parent) {
  const parentRect = parent.getBoundingClientRect();
  const isRightOf = rect.left > parentRect.right;
  const isBelow = rect.top > parentRect.bottom;
  const isLeftOf = rect.right < parentRect.left;
  const isAbove = rect.bottom < parentRect.top;

  // the scroll area only matters when rect is (partly) outside of the parent
  if (!isRightOf && !isBelow && !isLeftOf && !isAbove) {
    return true;
  }

  const parentTop = parentRect.top;
  const parentLeft = parentRect.left;
  const parentScrollArea = {
    top: parentTop - parent.scrollTop,
    bottom: parentTop - parent.scrollTop + parent.scrollHeight,
    left: parentLeft - parent.scrollLeft,
    right: parentLeft - parent.scrollLeft + parent.scrollWidth
  };

  //In theory, we should just be able to look at the scroll area as a superset of the parentRect,
  //but that's not true in Firefox
  if (
    (isRightOf && rect.left > parentScrollArea.right) ||
    (isBelow && rect.top > parentScrollArea.bottom) ||
    (isLeftOf && rect.right < parentScrollArea.left) ||
    (isAbove && rect.bottom < parentScrollArea.top)
  ) {
    return false;
  }

  const style = window.getComputedStyle(parent);

  if (isRightOf || isBelow) {
    return (
      style.overflow === 'scroll' ||
      style.overflow === 'auto' ||
      parent instanceof window.HTMLBodyElement ||
      parent instanceof window.HTMLHtmlElement
    );
  }

  return true;
}

export default visuallyOverlaps;
