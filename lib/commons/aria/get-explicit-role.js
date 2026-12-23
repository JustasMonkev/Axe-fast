import isValidRole from './is-valid-role';
import { getNodeFromTree, tokenList } from '../../core/utils';
import AbstractVirtuaNode from '../../core/base/virtual-node/abstract-virtual-node';

function getExplicitRole(vNode, { fallback, abstracts, dpub } = {}) {
  vNode = vNode instanceof AbstractVirtuaNode ? vNode : getNodeFromTree(vNode);

  if (vNode.props.nodeType !== 1) {
    return null;
  }

  const roleAttr = (vNode.attr('role') || '').trim().toLowerCase();
  if (!roleAttr) {
    return null;
  }

  const roleList = fallback === false ? [roleAttr] : tokenList(roleAttr);

  const isIgnoredDpubRole = role => !dpub && role.startsWith('doc-');

  // Get the first valid role:
  const firstValidRole = roleList.find(role => {
    if (fallback && isIgnoredDpubRole(role)) {
      return false;
    }
    return isValidRole(role, { allowAbstract: abstracts });
  });

  return !firstValidRole || isIgnoredDpubRole(firstValidRole)
    ? null
    : firstValidRole;
}

export default getExplicitRole;
