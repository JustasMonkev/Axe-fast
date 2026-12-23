import { getComposedParent, isVisibleToScreenReaders } from '../../commons/dom';
import { getExplicitRole } from '../../commons/aria';
import getOwners from '../../commons/aria/get-owners';
import { getNodeFromTree } from '../../core/utils';

function dlitemEvaluate(node, options, virtualNode) {
  let owners = getOwners(virtualNode);
  let parent = getComposedParent(node);
  let parentTagName = parent.nodeName.toUpperCase();
  let parentRole = getExplicitRole(parent);

  if (
    parentTagName === 'DIV' &&
    ['presentation', 'none', null].includes(parentRole)
  ) {
    owners = owners.concat(getOwners(getNodeFromTree(parent)));
    parent = getComposedParent(parent);
    parentTagName = parent.nodeName.toUpperCase();
    parentRole = getExplicitRole(parent);
  }

  // Unlike with UL|OL+LI, DT|DD must be in a DL
  return (
    isDescriptionList(parentTagName, parentRole) ||
    owners.some(
      owner =>
        isDescriptionList(
          owner.props.nodeName.toUpperCase(),
          getExplicitRole(owner)
        ) && isVisibleToScreenReaders(owner)
    )
  );
}

function isDescriptionList(tagName, role) {
  return (
    tagName === 'DL' &&
    (!role || ['presentation', 'none', 'list'].includes(role))
  );
}

export default dlitemEvaluate;
