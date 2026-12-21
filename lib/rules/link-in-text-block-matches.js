import { sanitize } from '../commons/text';
import { isVisibleOnScreen, isInTextBlock } from '../commons/dom';
import { getExplicitRole } from '../commons/aria';

function linkInTextBlockMatches(node) {
  const role = getExplicitRole(node);

  if (role && role !== 'link') {
    return false;
  }
  if (!isVisibleOnScreen(node)) {
    return false;
  }
  if (!sanitize(node.innerText)) {
    return false;
  }

  return isInTextBlock(node);
}

export default linkInTextBlockMatches;
