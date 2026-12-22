import getExplicitRole from '../commons/aria/get-explicit-role';
import isFormAssociated from '../commons/forms/is-form-associated';
import accessibleTextVirtual from '../commons/text/accessible-text-virtual';
import labelText from '../commons/text/label-text';
import sanitize from '../commons/text/sanitize';
import isComboboxPopup from '../commons/aria/is-combobox-popup';
import getElementSpec from '../commons/standards/get-element-spec';
import queryDom from '../commons/dom/query-dom';

/**
 * Filter out elements that have a naming method (i.e. img[alt], table > caption, etc.)
 */
function noNamingMethodMatches(node, virtualNode) {
  const { namingMethods } = getElementSpec(virtualNode);
  const isSummaryWithExplicitRole =
    virtualNode.props.nodeName === 'summary' &&
    ![null, 'none', 'presentation'].includes(
      getExplicitRole(virtualNode, { fallback: true, dpub: true })
    );
  if (
    namingMethods &&
    namingMethods.length !== 0 &&
    !isSummaryWithExplicitRole
  ) {
    return false;
  }
  if (isFormAssociated(virtualNode) && isNamedByLabel(virtualNode)) {
    return false;
  }
  // Additionally, ignore combobox that get their name from a descendant input:
  if (
    getExplicitRole(virtualNode) === 'combobox' &&
    queryDom(virtualNode, 'input:not([type="hidden"])').length
  ) {
    return false;
  }
  // Ignore listboxes that are referenced by a combobox
  // Other roles don't require a name at all, or require one anyway
  if (isComboboxPopup(virtualNode, { popupRoles: ['listbox'] })) {
    return false;
  }
  return true;
}

function isNamedByLabel(virtualNode) {
  try {
    const label = sanitize(labelText(virtualNode));
    return (
      label !== '' && label === sanitize(accessibleTextVirtual(virtualNode))
    );
  } catch {
    return false;
  }
}

export default noNamingMethodMatches;
