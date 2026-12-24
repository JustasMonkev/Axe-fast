import { nodeLookup } from '../../core/utils';
import memoize from '../../core/utils/memoize';
import {
  nativelyHidden,
  displayHidden,
  visibilityHidden,
  contentVisibiltyHidden,
  detailsHidden,
  selectButtonHidden
} from './visibility-methods';

/**
 * Determine if an element is hidden from screenreaders and visual users
 * @method isHiddenForEveryone
 * @memberof axe.commons.dom
 * @param {VirtualNode} vNode The Virtual Node
 * @param {Object} [options]
 * @param {Boolean} [options.skipAncestors] If the ancestor tree should be not be used
 * @param {Boolean} [options.isAncestor] If this function is being called on an ancestor for the target node
 * @return {Boolean} The element's visibility state
 */
export default function isHiddenForEveryone(
  vNode,
  { skipAncestors, isAncestor = false } = {}
) {
  vNode = nodeLookup(vNode).vNode;

  if (skipAncestors) {
    return isHiddenSelf(vNode, isAncestor);
  }

  return isHiddenAncestors(vNode, isAncestor);
}

/**
 * Check the element for visibility state
 */
function isHiddenSelf(vNode, isAncestor) {
  if (isNotRendered(vNode)) {
    return true;
  }

  if (!vNode.actualNode) {
    return false;
  }

  return isAncestor
    ? contentVisibiltyHidden(vNode, { isAncestor })
    : visibilityHidden(vNode);
}

/**
 * Check the element for a state that hides it and all its descendants
 */
const isNotRendered = memoize(
  function isNotRenderedMemoized(vNode) {
    if (nativelyHidden(vNode)) {
      return true;
    }

    if (!vNode.actualNode) {
      return false;
    }

    return (
      detailsHidden(vNode) ||
      displayHidden(vNode) ||
      selectButtonHidden(vNode) ||
      isDetached(vNode)
    );
  },
  { primitive: true }
);

/**
 * Browsers give a detached element no computed styles
 */
function isDetached(vNode) {
  return (
    (vNode.props.nodeName === 'area' ||
      !vNode.getComputedStylePropertyValue('display')) &&
    !vNode.actualNode.isConnected
  );
}

/**
 * Check the element and ancestors for visibility state
 */
const isHiddenAncestors = memoize(
  function isHiddenAncestorsMemoized(vNode, isAncestor) {
    return (
      (!!vNode.parent && isHiddenAncestors(vNode.parent, true)) ||
      isHiddenSelf(vNode, isAncestor)
    );
  },
  { primitive: true }
);
