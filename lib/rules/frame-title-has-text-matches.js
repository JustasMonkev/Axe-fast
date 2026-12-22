import { getFrameName } from '../checks/navigation/unique-frame-title-evaluate';

function frameTitleHasTextMatches(node, virtualNode) {
  return !!getFrameName(virtualNode);
}

export default frameTitleHasTextMatches;
