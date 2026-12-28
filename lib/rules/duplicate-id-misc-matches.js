import { getRootNode, isFocusable } from '../commons/dom';
import { isAccessibleRef } from '../commons/aria';
import getElementsWithId from '../commons/dom/get-elements-with-id';

function duplicateIdMiscMatches(node, virtualNode) {
  const id = virtualNode.attr('id').trim();
  const idMatchingElms = getElementsWithId(getRootNode(node), id);

  return (
    !isAccessibleRef(node) && idMatchingElms.every(elm => !isFocusable(elm))
  );
}

export default duplicateIdMiscMatches;
