import getAccessibleRefs from './get-accessible-refs';
import getResolvedRefs from '../dom/get-resolved-refs';
import isVisibleToScreenReaders from '../dom/is-visible-to-screenreader';
import { contains, getNodeFromTree } from '../../core/utils';

const childlessNodeNames = ['br', 'img', 'input', 'select', 'textarea'];

/**
 * Get the elements which claim an element with aria-owns. Elements for which
 * browsers ignore aria-owns are left out
 *
 * @param {VirtualNode} virtualNode
 * @return {VirtualNode[]} Owners
 */
export default function getOwnersVirtual(virtualNode) {
  if (!virtualNode.actualNode) {
    return [];
  }

  return getAccessibleRefs(virtualNode, { attr: 'aria-owns' })
    .map(ref => getNodeFromTree(ref))
    .filter(
      owner =>
        owner &&
        !childlessNodeNames.includes(owner.props.nodeName) &&
        !contains(virtualNode, owner) &&
        isVisibleToScreenReaders(owner) &&
        getResolvedRefs(owner, 'aria-owns').includes(virtualNode)
    );
}
