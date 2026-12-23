import standards from '../../standards';
import { isVisibleToScreenReaders, getResolvedRefs } from '../../commons/dom';
import { visibleVirtual } from '../../commons/text';
import { querySelectorAll, tokenList } from '../../core/utils';
import cache from '../../core/base/cache';
import {
  getExplicitRole,
  getRole,
  getAriaValue,
  hasAriaValue
} from '../../commons/aria';

const liveRegionRoles = ['alert', 'log', 'status'];
const notInWord = /[^\p{L}\p{M}\p{N}'’-]+/gu;
const phrase =
  /\S\s\S|[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}]/u;

/**
 * Check if `aria-errormessage` references an element that also uses a technique to announce the message (aria-live, aria-describedby, etc.),
 * or if a live region elsewhere on the page repeats it.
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
 *       <td>The value of the `aria-errormessage` attribute</td>
 *     </tr>
 *   </tbody>
 * </table>
 *
 * @memberof checks
 * @return {Mixed} True if aria-errormessage references an existing element that uses a supported technique. Undefined if it does not reference an existing element, or if it is unclear that a live region announces the message. False otherwise.
 */
export default function ariaErrormessageEvaluate(node, options, virtualNode) {
  options = Array.isArray(options) ? options : [];

  const errorMessageAttr = getAriaValue(virtualNode, 'aria-errormessage').value;
  const hasAttr = hasAriaValue(virtualNode, 'aria-errormessage');
  const invaid = getAriaValue(virtualNode, 'aria-invalid').value;
  const hasInvallid = hasAriaValue(virtualNode, 'aria-invalid');

  // pass if aria-invalid is not set or set to false as we don't
  // need to check the referenced node since it is not applicable
  if (!hasInvallid || invaid === 'false') {
    return true;
  }

  function validateAttrValue(attr) {
    if (attr.trim() === '') {
      return standards.ariaAttrs['aria-errormessage'].allowEmpty;
    }

    const errormessageTokens = tokenList(attr);
    if (errormessageTokens.length > 1) {
      this.data({ messageKey: 'unsupported', values: errormessageTokens });
      return false;
    }
    let idref;

    try {
      idref = getResolvedRefs(virtualNode, 'aria-errormessage')[0];
    } catch {
      this.data({
        messageKey: 'idrefs',
        values: errormessageTokens
      });
      return undefined;
    }

    if (idref) {
      if (!isVisibleToScreenReaders(idref)) {
        this.data({
          messageKey: 'hidden',
          values: errormessageTokens
        });
        return false;
      }
      const describedbyTokens = tokenList(
        getAriaValue(virtualNode, 'aria-describedby').value ?? ''
      );
      if (
        getExplicitRole(idref) === 'alert' ||
        isInLiveRegion(idref) ||
        errormessageTokens.some(token => describedbyTokens.includes(token))
      ) {
        return true;
      }

      const liveRegionTexts = getPageLiveRegionTexts();
      if (!liveRegionTexts.length) {
        return false;
      }

      const message = getWords(idref);
      const isPhrase = phrase.test(message);
      if (
        message.trim() &&
        liveRegionTexts.some(
          text => text === message || (isPhrase && text.includes(message))
        )
      ) {
        return true;
      }

      this.data({ messageKey: 'liveRegion', values: errormessageTokens });
      return undefined;
    }

    return;
  }

  // limit results to elements that actually have this attribute
  if (options.indexOf(errorMessageAttr) === -1 && hasAttr) {
    this.data(tokenList(errorMessageAttr));
    return validateAttrValue.call(this, errorMessageAttr);
  }

  return true;
}

function getPageLiveRegionTexts() {
  return cache.get('ariaErrormessageLiveRegionTexts', () =>
    querySelectorAll(axe._tree[0], '*')
      .filter(vNode => isLiveRegion(vNode) && isVisibleToScreenReaders(vNode))
      .map(getWords)
  );
}

function getWords(vNode) {
  return ` ${visibleVirtual(vNode, true).replace(notInWord, ' ').trim()} `;
}

function isInLiveRegion(vNode) {
  while (vNode && getAriaValue(vNode, 'aria-live').value !== 'off') {
    if (isLiveRegion(vNode)) {
      return true;
    }
    vNode = vNode.parent;
  }
  return false;
}

function isLiveRegion(vNode) {
  const { value } = getAriaValue(vNode, 'aria-live');
  if (['assertive', 'polite', 'off'].includes(value)) {
    return value !== 'off';
  }
  return liveRegionRoles.includes(getRole(vNode));
}
