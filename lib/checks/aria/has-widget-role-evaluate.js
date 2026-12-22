import { getRoleType, getExplicitRole } from '../../commons/aria';
import standards from '../../standards';

/**
 * Check if an elements `role` attribute uses any widget or composite role values.
 *
 * Widget roles are taken from the `ariaRoles` standards object from the roles `type` and `superclassRole` properties.
 *
 * @memberof checks
 * @return {Boolean} True if the element uses a `widget` or `composite` role. False otherwise.
 */
function hasWidgetRoleEvaluate(node, options, virtualNode) {
  const role = getExplicitRole(virtualNode);
  if (role === null) {
    return false;
  }
  const roleType = getRoleType(role);
  return (
    roleType === 'widget' ||
    roleType === 'composite' ||
    !!standards.ariaRoles[role]?.superclassRole?.includes('widget')
  );
}

export default hasWidgetRoleEvaluate;
