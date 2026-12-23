import { isValidRole, getExplicitRole, getRole } from '../../commons/aria';
import getOwners from '../../commons/aria/get-owners';
import { isVisibleToScreenReaders } from '../../commons/dom';

const listRoles = ['presentation', 'none', 'list'];

export default function listitemEvaluate(node, options, virtualNode) {
  const { parent } = virtualNode;
  if (!parent) {
    // Can only happen with detached DOM nodes and roots:
    return undefined;
  }

  const parentExplicitRole = getExplicitRole(parent);
  const parentRole = getRole(parent);

  if (listRoles.includes(parentRole)) {
    return true;
  }

  if (
    getOwners(virtualNode).some(
      owner =>
        listRoles.includes(getRole(owner)) && isVisibleToScreenReaders(owner)
    )
  ) {
    return true;
  }

  if (parentExplicitRole && isValidRole(parentExplicitRole)) {
    this.data({
      messageKey: 'roleNotValid'
    });
  }
  return false;
}
