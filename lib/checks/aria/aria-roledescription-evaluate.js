import { getRole, getRoleType } from '../../commons/aria';

/**
 * Check that `aria-roledescription` is used on a supported semantic role.
 *
 * @memberof checks
 * @param {String[]} options.supportedRoles List of ARIA roles that support the `aria-roledescription` attribute
 * @return {Mixed} True if the semantic role supports `aria-roledescription`. Undefined if it has another role, or is a form control without a role. False otherwise.
 */
function ariaRoledescriptionEvaluate(node, options = {}, virtualNode) {
  const role = getRole(virtualNode);
  const supportedRoles = options.supportedRoles || [];

  if (supportedRoles.includes(role)) {
    return true;
  }

  if (
    role
      ? role !== 'presentation' && role !== 'none'
      : getRoleType(virtualNode) === 'widget'
  ) {
    return undefined;
  }

  return false;
}

export default ariaRoledescriptionEvaluate;
