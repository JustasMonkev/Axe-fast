import { accessibleTextVirtual, sanitize } from '../commons/text';

function frameTitleHasTextMatches(node, virtualNode) {
  return !!sanitize(accessibleTextVirtual(virtualNode));
}

export default frameTitleHasTextMatches;
