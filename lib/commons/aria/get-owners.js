import getExplicitRole from './get-explicit-role';
import getResolvedRefs from '../dom/get-resolved-refs';
import queryDom from '../dom/query-dom';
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

/**
 * Get the elements that reference an element with `aria-owns`. Elements which cannot own others are left out, but owners can be hidden
 * @param {VirtualNode} vNode
 * @return {VirtualNode[]}
 */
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
