import { nodeLookup } from '../../core/utils';
import queryDom from './query-dom';
import focusDisabled from './focus-disabled';

/**
 * Determines if an element is focusable without considering its tabindex
 * @method isNativelyFocusable
 * @memberof axe.commons.dom
 * @instance
 * @param {HTMLElement|VirtualNode} el The HTMLElement
 * @return {Boolean} True if the element is in the focus order but wouldn't be
 * if its tabindex were removed. Else, false.
 */
function isNativelyFocusable(el) {
  const { vNode } = nodeLookup(el);

  return !!vNode && canFocusNatively(vNode) && !focusDisabled(vNode);
}

export function canFocusNatively(vNode) {
  switch (vNode.props.nodeName) {
    case 'a':
    case 'area':
      return vNode.hasAttr('href');
    case 'input':
      return vNode.props.type !== 'hidden';
    case 'textarea':
    case 'select':
    case 'summary':
    case 'button':
      return true;
    case 'details':
      return !queryDom(vNode, 'summary').length;
  }
  return false;
}

export default isNativelyFocusable;
