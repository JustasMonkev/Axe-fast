import {
  validateAttrValue,
  getAriaValue,
  getExplicitRole,
  getRole
} from '../../commons/aria';
import standards from '../../standards';

/**
 * Check that each ARIA attribute on an element has a valid value.
 *
 * Valid ARIA attribute values are taken from the `ariaAttrs` standards object from an attributes `type` property.
 *
 * ##### Data:
 * <table class="props">
 *   <thead>
 *     <tr>
 *       <th>Type</th>
 *       <th>Description</th>
 *     </tr>
 *   </thead>
 *   <tbody>
 *     <tr>
 *       <td><code>Mixed</code></td>
 *       <td>Object with Strings `messageKey` and `needsReview` if `aria-current` or `aria-describedby` are invalid. Otherwise a list of all invalid ARIA attributes and their value</td>
 *     </tr>
 *   </tbody>
 * </table>
 *
 * @memberof checks
 * @return {Mixed} True if all ARIA attributes have a valid value. Undefined for invalid `aria-current` or `aria-describedby` values. False otherwise.
 */
export default function ariaValidAttrValueEvaluate(node, options, virtualNode) {
  options = Array.isArray(options.value) ? options.value : [];

  let needsReview = '';
  let messageKey = '';
  const invalid = [];
  const aria = /^aria-/;
  const skipAttrs = ['aria-errormessage'];

  const reviewMissingId = attrName => {
    needsReview = `${attrName}="${getAriaValue(virtualNode, attrName).value}"`;
    // TODO: es-modules_tree
    messageKey =
      axe._tree && axe._tree[0]._hasShadowRoot ? 'noIdShadow' : 'noId';
  };

  const preChecks = {
    'aria-checked': () => {
      if (
        virtualNode.attr('aria-checked')?.toLowerCase() === 'mixed' &&
        getRole(virtualNode) === 'switch'
      ) {
        needsReview = 'aria-checked="mixed"';
        messageKey = 'switchMixed';
      }

      return true;
    },
    // aria-controls should only check if element exists if the element
    // has aria-expanded=true or aria-selected=true (tabs), and does not
    // have aria-haspopup (may load later)
    // @see https://github.com/dequelabs/axe-core/issues/1463
    // @see https://github.com/dequelabs/axe-core/issues/4202
    // @see https://github.com/dequelabs/axe-core/issues/4363
    'aria-controls': validValue => {
      const hasPopup = !['false', null].includes(
        getAriaValue(virtualNode, 'aria-haspopup').value ?? null
      );

      // only a popup that is not in the DOM (yet) needs review
      if (hasPopup && !validValue) {
        needsReview = `aria-controls="${getAriaValue(virtualNode, 'aria-controls').value}"`;
        messageKey = 'controlsWithinPopup';
      }

      if (hasPopup || validValue) {
        return false;
      }

      const role = getRole(virtualNode);
      const expanded = getAriaValue(virtualNode, 'aria-expanded').value;
      if (role === 'combobox') {
        return expanded === 'true';
      }

      const selected = getAriaValue(virtualNode, 'aria-selected').value;
      const isOpenTab =
        role === 'tab' &&
        expanded !== 'false' &&
        selected &&
        selected !== 'false';
      if (expanded === 'true' || isOpenTab) {
        reviewMissingId('aria-controls');
      }

      return false;
    },
    // aria-current should mark as needs review if any value is used that is
    // not one of the valid values (since any value is treated as "true")
    'aria-current': validValue => {
      if (!validValue) {
        needsReview = `aria-current="${getAriaValue(virtualNode, 'aria-current').value}"`;
        messageKey = 'ariaCurrent';
      }

      return;
    },
    // aria-owns should only check if element exists if the element
    // doesn't have aria-expanded=false (combobox)
    // @see https://github.com/dequelabs/axe-core/issues/1524
    // @see https://github.com/dequelabs/axe-core/issues/4202
    'aria-owns': validValue => {
      const expanded = getAriaValue(virtualNode, 'aria-expanded').value;
      if (expanded === 'true' && getRole(virtualNode) === 'combobox') {
        return true;
      }

      if (
        !validValue &&
        expanded !== 'false' &&
        getExplicitRole(virtualNode) !== 'combobox'
      ) {
        reviewMissingId('aria-owns');
      }

      return false;
    },
    // aria-describedby should not mark missing element as violation but
    // instead as needs review
    // @see https://github.com/dequelabs/axe-core/issues/1151
    'aria-describedby': validValue => {
      if (!validValue) {
        needsReview = `aria-describedby="${getAriaValue(virtualNode, 'aria-describedby').value}"`;
        // TODO: es-modules_tree
        messageKey =
          axe._tree && axe._tree[0]._hasShadowRoot ? 'noIdShadow' : 'noId';
      }

      return;
    },
    // aria-labelledby should not mark missing element as violation but
    // instead as needs review
    // @see https://github.com/dequelabs/axe-core/issues/2621
    'aria-labelledby': validValue => {
      if (!validValue) {
        needsReview = `aria-labelledby="${getAriaValue(virtualNode, 'aria-labelledby').value}"`;
        // TODO: es-modules_tree
        messageKey =
          axe._tree && axe._tree[0]._hasShadowRoot ? 'noIdShadow' : 'noId';
      }
    }
  };

  virtualNode.attrNames.forEach(attrName => {
    if (
      skipAttrs.includes(attrName) ||
      options.includes(attrName) ||
      !aria.test(attrName)
    ) {
      return;
    }

    let validValue;
    const attrValue = virtualNode.attr(attrName);

    try {
      validValue = validateAttrValue(virtualNode, attrName);
    } catch {
      needsReview = `${attrName}="${attrValue}"`;
      messageKey = 'idrefs';
      return;
    }

    if (
      (preChecks[attrName] ? preChecks[attrName](validValue) : true) &&
      !validValue
    ) {
      if (attrValue === '' && !isStringType(attrName)) {
        needsReview = attrName;
        messageKey = 'empty';
      } else {
        invalid.push(`${attrName}="${attrValue}"`);
      }
    }
  });

  if (invalid.length) {
    this.data(invalid);
    return false;
  }

  if (needsReview) {
    this.data({ messageKey, needsReview });
    return undefined;
  }

  return true;
}

function isStringType(attrName) {
  return standards.ariaAttrs[attrName]?.type === 'string';
}
