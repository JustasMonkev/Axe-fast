import nodeLookup from './node-lookup';
import { getRelative } from './native-props';

/**
 * Get the scroll position of given element
 * @method getScroll
 * @memberof axe.utils
 * @param {Element|VirtualNode} node
 * @param {buffer} (Optional) allowed negligence in overflow
 * @returns {Object | undefined}
 */
export default function getScroll(node, buffer) {
  // assigned in the body rather than as a default parameter: default
  // parameters are excluded from fn.length, which memoize uses to decide how
  // many arguments to cache on, so `buffer` would be left out of the key
  buffer ??= 0;

  const { vNode: treeNode, domNode: elm } = nodeLookup(node);
  const overflow = treeNode?.getComputedStylePropertyValue('overflow');
  if (
    overflow === 'visible' ||
    overflow === 'hidden' ||
    (overflow && !/auto|scroll/.test(overflow))
  ) {
    return;
  }

  const overflowX =
    getRelative(elm, 'scrollWidth') > getRelative(elm, 'clientWidth') + buffer;
  const overflowY =
    getRelative(elm, 'scrollHeight') >
    getRelative(elm, 'clientHeight') + buffer;

  /**
   * if there is neither `overflow-x` or `overflow-y`
   * -> return
   */
  if (!(overflowX || overflowY)) {
    return;
  }

  const style = window.getComputedStyle(elm);
  const scrollableX = isScrollable(style, 'overflow-x');
  const scrollableY = isScrollable(style, 'overflow-y');

  /**
   * check direction of `overflow` and `scrollable`
   */
  if ((overflowX && scrollableX) || (overflowY && scrollableY)) {
    return {
      elm,
      top: elm.scrollTop,
      left: elm.scrollLeft
    };
  }
}

function isScrollable(style, prop) {
  const overflowProp = style.getPropertyValue(prop);
  return ['scroll', 'auto'].includes(overflowProp);
}
