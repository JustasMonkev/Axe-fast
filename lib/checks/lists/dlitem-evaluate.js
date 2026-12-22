import { getExplicitRole } from '../../commons/aria';

function dlitemEvaluate(node, options, virtualNode) {
  let { parent } = virtualNode;
  let parentRole = parent && getExplicitRole(parent);

  if (
    parent?.props.nodeName === 'div' &&
    ['presentation', 'none', null].includes(parentRole)
  ) {
    parent = parent.parent;
    parentRole = parent && getExplicitRole(parent);
  }

  if (!parent) {
    return undefined;
  }

  // Unlike with UL|OL+LI, DT|DD must be in a DL
  if (parent.props.nodeName !== 'dl') {
    return false;
  }

  if (!parentRole || ['presentation', 'none', 'list'].includes(parentRole)) {
    return true;
  }

  return false;
}

export default dlitemEvaluate;
