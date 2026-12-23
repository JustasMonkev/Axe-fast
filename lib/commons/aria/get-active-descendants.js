import allowedAttr from './allowed-attr';
import getRole from './get-role';
import hasAriaValue from './has-aria-value';
import getResolvedRefs from '../dom/get-resolved-refs';
import queryDom from '../dom/query-dom';
import cache from '../../core/base/cache';

export default function getActiveDescendants() {
  return cache.get('activeDescendants', () => {
    const activeDescendants = [];
    const vOwners = queryDom(axe._tree[0], '*', vNode =>
      hasAriaValue(vNode, 'aria-activedescendant')
    );
    for (const vOwner of vOwners) {
      if (
        !vOwner.isFocusable ||
        !allowedAttr(getRole(vOwner)).includes('aria-activedescendant')
      ) {
        continue;
      }

      const [vActiveDescendant] = getResolvedRefs(
        vOwner,
        'aria-activedescendant'
      );
      if (vActiveDescendant && vActiveDescendant !== vOwner) {
        activeDescendants.push({
          owner: vOwner,
          activeDescendant: vActiveDescendant
        });
      }
    }

    return activeDescendants;
  });
}
