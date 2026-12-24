import { getVirtualNode } from '../../core/utils';
import memoize from '../../core/utils/memoize';
import isHiddenForEveryone from './is-hidden-for-everyone';
import {
  ariaHidden,
  areaHidden,
  selectButtonInert
} from './visibility-methods';
import isInert from './is-inert';
import getOwners, { canGridAddOwned } from '../aria/get-owners';

const resolving = new Set();

/**
 * Determine if an element is visible to a screen reader
 * @method isVisibleToScreenReaders
 * @memberof axe.commons.dom
 * @param {VirtualNode} vNode The Virtual Node
 * @return {Boolean} True if the element is visible to a screen reader
 */
export default function isVisibleToScreenReaders(vNode) {
  vNode = getVirtualNode(vNode);
  return isVisibleToScreenReadersVirtual(vNode);
}

/**
 * Check the element and ancestors
 */
const isVisibleToScreenReadersVirtual = memoize(
  function isVisibleToScreenReadersMemoized(vNode, isAncestor) {
    if (
      vNode.props.nodeName !== 'area' &&
      isInHiddenTree(vNode) &&
      !canGridAddOwned()
    ) {
      return false;
    }

    if (
      ariaHidden(vNode) ||
      isInert(vNode, { skipAncestors: true, isAncestor }) ||
      selectButtonInert(vNode)
    ) {
      return false;
    }

    if (vNode.actualNode && vNode.props.nodeName === 'area') {
      return !areaHidden(vNode, isVisibleToScreenReadersVirtual);
    }

    if (isHiddenForEveryone(vNode, { skipAncestors: true, isAncestor })) {
      return false;
    }

    if (!vNode.parent) {
      return true;
    }

    return (
      isVisibleToScreenReadersVirtual(vNode.parent, true) ||
      hasVisibleOwner(vNode)
    );
  },
  { primitive: true }
);

/**
 * Browsers compute the styles in a hidden tree only when a script asks for them,
 * which is slow. An `area` can be visible in a hidden tree.
 */
export const isInHiddenTree = memoize(
  function isInHiddenTreeMemoized({ parent }) {
    return (
      !!parent &&
      parent.props.nodeName !== 'area' &&
      (isInHiddenTree(parent) ||
        isHiddenForEveryone(parent, { skipAncestors: true, isAncestor: true }))
    );
  },
  { primitive: true }
);

function hasVisibleOwner(vNode) {
  const owners = getOwners(vNode);
  if (
    !owners.length ||
    resolving.has(vNode) ||
    isHiddenForEveryone(vNode.parent, { isAncestor: true }) ||
    isInert(vNode.parent, { isAncestor: true })
  ) {
    return false;
  }

  resolving.add(vNode);
  try {
    return owners.some(owner => isVisibleToScreenReadersVirtual(owner));
  } finally {
    resolving.delete(vNode);
  }
}
