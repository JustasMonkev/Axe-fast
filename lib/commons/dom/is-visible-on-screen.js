import { nodeLookup } from '../../core/utils';
import memoize from '../../core/utils/memoize';
import isHiddenForEveryone from './is-hidden-for-everyone';
import {
  opacityHidden,
  scrollHidden,
  overflowHidden,
  clipHidden,
  areaHidden
} from './visibility-methods';
import isOffscreen from './is-offscreen';

/**
 * Determine if an element is visible on screen
 * @method isVisibleOnScreen
 * @memberof axe.commons.dom
 * @param {VirtualNode} vNode The Virtual Node
 * @return {Boolean} True if the element is visible on screen
 */
export default function isVisibleOnScreen(vNode) {
  vNode = nodeLookup(vNode).vNode;
  return isVisibleOnScreenVirtual(vNode);
}

const isVisibleOnScreenVirtual = memoize(
  function isVisibleOnScreenMemoized(vNode, isAncestor) {
    if (vNode.actualNode && vNode.props.nodeName === 'area') {
      return !areaHidden(vNode, isVisibleOnScreenVirtual);
    }

    if (vNode.parent && !isVisibleOnScreenVirtual(vNode.parent, true)) {
      return false;
    }

    if (isHiddenForEveryone(vNode, { skipAncestors: true, isAncestor })) {
      return false;
    }

    if (
      vNode.actualNode &&
      (opacityHidden(vNode) ||
        scrollHidden(vNode) ||
        overflowHidden(vNode, { isAncestor }) ||
        clipHidden(vNode) ||
        isOffscreen(vNode, { isAncestor }))
    ) {
      return false;
    }

    return true;
  },
  { primitive: true }
);
