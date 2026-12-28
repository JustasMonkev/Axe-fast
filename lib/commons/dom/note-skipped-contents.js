import cache from '../../core/base/cache';
import getRootNode from '../../core/utils/get-root-node';
import { callNative, getRelative } from '../../core/utils/native-props';

export default function noteSkippedContents({ actualNode }) {
  if (!cache.get('isRunning')) {
    return;
  }

  const roots = cache.get('rootsWithSkippedContents', () => new Map());
  const rootNode = getRootNode(actualNode);
  const { previous, container } = roots.get(rootNode) ?? {};
  if (
    previous === actualNode ||
    (container && callNative(container, 'contains', actualNode))
  ) {
    return;
  }

  const commonAncestor = previous && getCommonAncestor(previous, actualNode);
  roots.set(rootNode, { previous: actualNode, container: commonAncestor });
  if (commonAncestor) {
    cache.get('skippedContents', () => []).push(commonAncestor);
  }
}

function getCommonAncestor(node, other) {
  while (node && !callNative(node, 'contains', other)) {
    node = getRelative(node, 'parentNode');
  }
  return node;
}
