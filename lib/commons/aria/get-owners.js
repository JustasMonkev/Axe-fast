import getExplicitRole from './get-explicit-role';
import getResolvedRefs from '../dom/get-resolved-refs';
import queryDom from '../dom/query-dom';
import cache from '../../core/base/cache';
import contains from '../../core/utils/contains';
import memoize from '../../core/utils/memoize';

const childlessNodeNames = [
  'area',
  'br',
  'col',
  'colgroup',
  'embed',
  'frame',
  'hr',
  'iframe',
  'img',
  'input',
  'map',
  'option',
  'progress',
  'textarea'
];
const childlessRoles = ['image', 'img', 'searchbox', 'textbox'];
const editableValues = ['', 'plaintext-only', 'true'];

export default function getOwners(vNode) {
  if (!vNode.actualNode) {
    return [];
  }

  let root = vNode;
  while (root.parent) {
    root = root.parent;
  }
  return getOwnersInTree(root).get(vNode) ?? [];
}

/**
 * Whether the grid can add an element that has an owner to the tree. The owners
 * are looked up once, so the moment of that lookup then decides if it is found.
 * @return {Boolean}
 */
export function canGridAddOwned() {
  return (
    !!cache.get('hasShadowRoot') && !!cache.get('selectorMap')['[aria-owns]']
  );
}

const getOwnersInTree = memoize(function getOwnersInTreeMemoized(root) {
  const owners = new Map();
  queryDom(root, '[aria-owns]', canOwn).forEach(owner => {
    getResolvedRefs(owner, 'aria-owns').forEach(vNode => {
      if (!vNode || contains(vNode, owner)) {
        return;
      }
      if (!owners.has(vNode)) {
        owners.set(vNode, []);
      }
      owners.get(vNode).push(owner);
    });
  });
  return owners;
});

function canOwn(vNode) {
  return (
    !childlessNodeNames.includes(vNode.props.nodeName) &&
    !childlessRoles.includes(getExplicitRole(vNode)) &&
    !editableValues.includes(vNode.attr('contenteditable')?.toLowerCase())
  );
}
