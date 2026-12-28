import { getRole } from '../commons/aria';
import getTextContent from '../commons/dom/get-text-content';
import { getNodeName, getRelative } from '../core/utils/native-props';

export default function pAsHeadingMatches(node, virtualNode) {
  if (virtualNode && getRole(virtualNode) === 'heading') {
    return false;
  }

  const nodeText = getTextContent(node).trim();
  const isSentence = /[.!?:;](?![.!?:;])/g;

  // Check that there is text, and it is not more than a single sentence
  if (nodeText.length === 0 || (nodeText.match(isSentence) || []).length >= 2) {
    return false;
  }

  // Grab sibling p element following the current node
  let sibling = getRelative(node, 'nextElementSibling');
  while (sibling) {
    if (
      getNodeName(sibling).toUpperCase() === 'P' &&
      getTextContent(sibling).trim() !== ''
    ) {
      return true;
    }
    sibling = getRelative(sibling, 'nextElementSibling');
  }

  return false;
}
