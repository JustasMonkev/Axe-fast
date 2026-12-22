import getRole from '../aria/get-role';
import removeUnicode from '../text/remove-unicode';
import memoize from '../../core/utils/memoize';
import isVisibleOnScreen from './is-visible-on-screen';

const hasTextOutsideLinks = memoize(
  function hasTextOutsideLinksMemoized(vNode) {
    if (vNode.props.nodeType === 3) {
      const text = removeUnicode(vNode.props.nodeValue, { punctuations: true });
      return text.trim() !== '';
    }
    if (getRole(vNode) === 'link' || !isVisibleOnScreen(vNode)) {
      return false;
    }
    return vNode.children.some(child => hasTextOutsideLinks(child));
  }
);

export default hasTextOutsideLinks;
