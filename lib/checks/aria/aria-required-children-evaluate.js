import {
  requiredOwned,
  requiredContext,
  getRole,
  getExplicitRole,
  getRoleType,
  getOwnedVirtual,
  getAriaValue
} from '../../commons/aria';
import getOwners from '../../commons/aria/get-owners';
import { getGlobalAriaAttrs } from '../../commons/standards';
import {
  getResolvedRefs,
  hasContentVirtual,
  isFocusable,
  isNativelyFocusable,
  isVisibleToScreenReaders
} from '../../commons/dom';
import { contentVisibiltyHidden } from '../../commons/dom/visibility-methods';
import { contains } from '../../core/utils';

const PRESENTATIONAL_ROLES = ['presentation', 'none'];
const NO_TEXT_ROLES = ['grid', 'list', 'treegrid'];
const ALLOWED_TEXT_NODES = [
  'audio',
  'canvas',
  'caption',
  'object',
  'svg',
  'video'
];
const DISPLAYS_WITHOUT_CONTAINMENT = [
  'contents',
  'inline',
  'inline list-item',
  'inline-table',
  'ruby',
  'ruby-text',
  'table',
  'table-footer-group',
  'table-header-group',
  'table-row',
  'table-row-group'
];
const CONTROL_TYPES = ['composite', 'widget'];

/**
 * Check that an element owns all required children for its explicit role.
 *
 * Required roles are taken from the `ariaRoles` standards object from the roles `requiredOwned` property.
 *
 * @memberof checks
 * @param {Boolean} options.reviewEmpty List of ARIA roles that should be flagged as "Needs Review" rather than a violation if the element has no owned children.
 * @data {String[]} List of all missing owned roles.
 * @returns {Mixed} True if the element owns all required roles. Undefined if `options.reviewEmpty=true` and the element has no owned children, or if other elements own all required children with `aria-owns`. False otherwise.
 */
export default function ariaRequiredChildrenEvaluate(
  node,
  options,
  virtualNode
) {
  const reviewEmpty =
    options && Array.isArray(options.reviewEmpty) ? options.reviewEmpty : [];
  const explicitRole = getExplicitRole(virtualNode, { dpub: true });
  const required = requiredOwned(explicitRole);
  if (required === null) {
    return true;
  }

  const { ownedRoles, groups } = getOwnedRoles(virtualNode, required);
  const requiredChildren = getRequiredChildren(required, ownedRoles);
  const actions = requiredChildren
    .flatMap(({ vNode }) =>
      vNode.actualNode ? getResolvedRefs(vNode, 'aria-actions') : []
    )
    .filter(action => CONTROL_TYPES.includes(getRoleType(action)));
  const isBusy = getAriaValue(virtualNode, 'aria-busy').value === 'true';
  const failText =
    NO_TEXT_ROLES.includes(explicitRole) &&
    requiredChildren.length > 0 &&
    !isBusy;
  const unallowed = ownedRoles.filter(({ role, vNode }) => {
    const isUnallowed =
      vNode.props.nodeType === 1
        ? !required.includes(role) &&
          !isAllowedInContext(role, explicitRole) &&
          !actions.includes(vNode)
        : failText && isStrayText(vNode, virtualNode);
    return isUnallowed && !getOtherOwners(vNode, virtualNode, groups).length;
  });

  if (unallowed.length) {
    this.relatedNodes(
      unallowed
        .map(({ vNode }) => (vNode.props.nodeType === 3 ? vNode.parent : vNode))
        .filter(
          (vNode, index, array) =>
            vNode !== virtualNode && array.indexOf(vNode) === index
        )
    );
    let messageKey = 'unallowed';
    let selectors = unallowed.map(({ vNode, attr }) =>
      vNode.props.nodeType === 3 && vNode.parent !== virtualNode
        ? `${vNode.parent.props.nodeName} > #text`
        : getUnallowedSelector(vNode, attr)
    );
    if (isBusy) {
      messageKey = 'aria-busy-fail';
    } else if (unallowed.every(isPresentationalConflict)) {
      // the children are only unallowed because an attribute stops their
      // presentational role from being applied
      messageKey = 'unallowedPresentational';
      selectors = unallowed.map(({ attr }) => `[${attr}]`);
    }

    this.data({
      messageKey,
      values: selectors
        .filter((selector, index, array) => array.indexOf(selector) === index)
        .join(', ')
    });
    return false;
  }

  if (
    requiredChildren.some(
      ({ vNode }) => !getOutsideOwners(vNode, virtualNode, groups).length
    )
  ) {
    return true;
  }

  if (isBusy) {
    this.data({ messageKey: 'aria-busy' });
    return true;
  }

  if (requiredChildren.length) {
    const owners = requiredChildren.flatMap(({ vNode }) =>
      getOutsideOwners(vNode, virtualNode, groups)
    );
    this.relatedNodes([...new Set(owners)]);
    this.data({ messageKey: 'ownedByOther' });
    return undefined;
  }

  this.data(required);

  // Only review empty nodes when a node is both empty and does not have an aria-owns relationship
  if (
    reviewEmpty.includes(explicitRole) &&
    !ownedRoles.some(
      owned =>
        isContent(owned) &&
        !getOtherOwners(owned.vNode, virtualNode, groups).length
    )
  ) {
    return undefined;
  }

  return false;
}

/**
 * Get all owned roles of an element, and the groups they were looked up in
 */
function getOwnedRoles(virtualNode, required) {
  let vNode;
  const ownedRoles = [];
  const groups = [];
  const ownedVirtual = getOwnedVirtual(virtualNode);
  while ((vNode = ownedVirtual.shift())) {
    if (vNode.props.nodeType === 3) {
      ownedRoles.push({ vNode, role: null });
    }
    if (vNode.props.nodeType !== 1 || !isVisibleToScreenReaders(vNode)) {
      continue;
    }

    const role = getRole(vNode, { noPresentational: true });
    const globalAriaAttr = getGlobalAriaAttr(vNode);
    const isWrapper =
      !role &&
      !globalAriaAttr &&
      !isFocusable(vNode) &&
      getRoleType(vNode) !== 'widget';

    // if owned node has no role or is presentational, or if role
    // allows group or rowgroup, we keep parsing the descendant tree.
    // this means intermediate roles between a required parent and
    // child will fail the check
    if (
      isWrapper ||
      (['group', 'rowgroup'].includes(role) &&
        required.some(requiredRole => requiredRole === role))
    ) {
      ownedVirtual.push(...vNode.children);
      if (role) {
        groups.push(vNode);
      }
    } else {
      const attr =
        globalAriaAttr || (vNode.hasAttr('tabindex') ? 'tabindex' : undefined);
      ownedRoles.push({ role, attr, vNode });
    }
  }

  return { ownedRoles, groups };
}

/**
 * Check if a text node has words and is in virtualNode without a group, a
 * caption or a graphic in between, and does not name or describe virtualNode
 * @param {VirtualNode} vNode
 * @param {VirtualNode} virtualNode
 * @return {Boolean}
 */
function isStrayText(vNode, virtualNode) {
  if (
    !vNode.actualNode ||
    !/[\p{L}\p{N}]/u.test(vNode.props.nodeValue) ||
    (contentVisibiltyHidden(vNode.parent, { isAncestor: true }) &&
      !DISPLAYS_WITHOUT_CONTAINMENT.includes(
        vNode.parent.getComputedStylePropertyValue('display')
      ))
  ) {
    return false;
  }
  const labels = [
    ...getResolvedRefs(virtualNode, 'aria-labelledby'),
    ...getResolvedRefs(virtualNode, 'aria-describedby')
  ];
  const owned = getResolvedRefs(virtualNode, 'aria-owns');
  let { parent } = vNode;
  while (parent && parent !== virtualNode) {
    if (
      ALLOWED_TEXT_NODES.includes(parent.props.nodeName) ||
      labels.includes(parent) ||
      getRole(parent, { noPresentational: true }) ||
      isOpaqueCustomElement(parent)
    ) {
      return false;
    }
    parent = owned.includes(parent) ? virtualNode : parent.parent;
  }
  return !!parent;
}

/**
 * Check if an element can have a closed shadow root, which may give its text a
 * role that cannot be seen from outside
 * @param {VirtualNode} vNode
 * @return {Boolean}
 */
function isOpaqueCustomElement({ props, actualNode }) {
  return props.nodeName.includes('-') && !actualNode.shadowRoot;
}

/**
 * Get the other elements that took an owned node, or a wrapper it is in, out of
 * the element with aria-owns. A group of the element does not take it out
 * @param {VirtualNode} vNode
 * @param {VirtualNode} virtualNode
 * @param {VirtualNode[]} groups
 * @return {VirtualNode[]}
 */
function getOtherOwners(vNode, virtualNode, groups) {
  while (vNode && vNode !== virtualNode) {
    const owners = getOwners(vNode).filter(isVisibleToScreenReaders);
    if (owners.length) {
      return owners.some(
        owner => owner === virtualNode || groups.includes(owner)
      )
        ? []
        : owners;
    }
    vNode = vNode.parent;
  }
  return [];
}

/**
 * Check if a role is allowed in the parent role because the parent is one
 * of its required context roles, even though it is not a required owned
 * role (e.g. `caption` in a `table`).
 * @param {String|null} role
 * @param {String} parentRole
 * @return {Boolean}
 */
function isAllowedInContext(role, parentRole) {
  const context = requiredContext(role);
  return !!context && context.includes(parentRole);
}

/**
 * Get the owned roles that are required
 */
function getRequiredChildren(required, ownedRoles) {
  return ownedRoles.filter(({ role }) => role && required.includes(role));
}

/**
 * Get the other owners of an owned node, unless one of them is in the element,
 * since the owned node then stays in it
 */
function getOutsideOwners(vNode, virtualNode, groups) {
  const owners = getOtherOwners(vNode, virtualNode, groups);
  return owners.some(owner => contains(virtualNode, owner)) ? [] : owners;
}

/**
 * Get the first global ARIA attribute the element has.
 * @param {VirtualNode} vNode
 * @return {String|null}
 */
function getGlobalAriaAttr(vNode) {
  return getGlobalAriaAttrs().find(attr => vNode.hasAttr(attr));
}

/**
 * Check if an owned element has a presentational role that is ignored because
 * of a global ARIA attribute or tabindex. A natively focusable element is not,
 * since removing the attribute would not make its role apply
 * @param {Object} ownedRole
 * @param {VirtualNode} ownedRole.vNode
 * @param {String} [ownedRole.attr] - Attribute which made the element unallowed
 * @return {Boolean}
 */
function isPresentationalConflict({ vNode, attr }) {
  return (
    !!attr &&
    !isNativelyFocusable(vNode) &&
    PRESENTATIONAL_ROLES.includes(getExplicitRole(vNode))
  );
}

/**
 * Return a simple selector for an unallowed element.
 * @param {VirtualNode} vNode
 * @param {String} [attr] - Optional attribute which made the element unallowed
 * @return {String}
 */
function getUnallowedSelector(vNode, attr) {
  const { nodeName, nodeType } = vNode.props;
  if (nodeType === 3) {
    return `#text`;
  }

  const role = getExplicitRole(vNode, { dpub: true });
  if (role && isPresentationalConflict({ vNode, attr })) {
    return `[role=${role}][${attr}]`;
  }
  if (role) {
    return `[role=${role}]`;
  }
  if (attr) {
    return nodeName + `[${attr}]`;
  }
  return nodeName;
}

/**
 * Check if the node has content, or is itself content
 * @Object {Object} OwnedRole
 * @property {VirtualNode} vNode
 * @returns {Boolean}
 */
function isContent({ vNode }) {
  if (vNode.props.nodeType === 3) {
    return vNode.props.nodeValue.trim().length > 0;
  }
  return hasContentVirtual(vNode, false, true);
}
