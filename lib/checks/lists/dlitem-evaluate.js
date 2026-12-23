import { isVisibleToScreenReaders } from '../../commons/dom';
import { getExplicitRole } from '../../commons/aria';
import getOwners from '../../commons/aria/get-owners';

function dlitemEvaluate(node, options, virtualNode) {
  let owners = getOwners(virtualNode);
  let { parent } = virtualNode;

  if (
    parent?.props.nodeName === 'div' &&
    ['presentation', 'none', null].includes(getExplicitRole(parent))
  ) {
    owners = owners.concat(getOwners(parent));
    parent = parent.parent;
  }

  if (
    owners.some(
      owner => isDescriptionList(owner) && isVisibleToScreenReaders(owner)
    )
  ) {
    return true;
  }

  // Unlike with UL|OL+LI, DT|DD must be in a DL
  return parent ? isDescriptionList(parent) : undefined;
}

function isDescriptionList(vNode) {
  const role = getExplicitRole(vNode);
  return (
    vNode.props.nodeName === 'dl' &&
    (!role || ['presentation', 'none', 'list'].includes(role))
  );
}

export default dlitemEvaluate;
