import getAriaValue from '../aria/get-aria-value';
import isFormAssociated from './is-form-associated';

const disabledNodeNames = ['fieldset', 'button', 'select', 'input', 'textarea'];

/**
 * Determines if an element disabled, or part of a disabled element
 *
 * IMPORANT: This method is fairly loose. There are significant differences in browsers of when
 * they'll announce a thing disabled. This tells us if any accessibility supported browser
 * identifies an element as disabled, but not if all of them do.
 *
 * @method isDisabled
 * @memberof axe.commons.forms
 * @param {VirtualNode} virtualNode
 * @return {boolean} whether or not the element is disabled in some way
 */
function isDisabled(virtualNode) {
  return getDisabledState(virtualNode, false);
}

export function isDisabledForDescription(control) {
  if (!isDisabled(control)) {
    return false;
  }
  if (
    !control.actualNode ||
    window.Element.prototype.matches.call(control.actualNode, ':disabled')
  ) {
    return true;
  }
  return getDisabledState(control, true);
}

function getDisabledState(virtualNode, ignoreFieldsets) {
  let disabledState = virtualNode._isDisabled;
  if (!ignoreFieldsets && typeof disabledState === 'boolean') {
    return disabledState; // From cache
  }

  const { nodeName } = virtualNode.props;
  const ariaDisabled = getAriaValue(virtualNode, 'aria-disabled').value;
  if (
    (disabledNodeNames.includes(nodeName) &&
      !(ignoreFieldsets && nodeName === 'fieldset') &&
      virtualNode.hasAttr('disabled')) ||
    isDisabledCustomElement(virtualNode)
  ) {
    disabledState = true; // Native
  } else if (ariaDisabled) {
    // ARIA
    disabledState = ariaDisabled === 'true';
  } else if (virtualNode.parent) {
    // Inherited
    disabledState = getDisabledState(virtualNode.parent, ignoreFieldsets);
  } else {
    // Default
    disabledState = false;
  }

  if (!ignoreFieldsets) {
    virtualNode._isDisabled = disabledState;
  }
  return disabledState;
}

function isDisabledCustomElement(vNode) {
  return (
    isFormAssociated(vNode) &&
    !!vNode.actualNode &&
    window.Element.prototype.matches.call(vNode.actualNode, ':disabled')
  );
}

export default isDisabled;
