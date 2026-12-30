import metadataFunctionMap from './metadata-function-map';
import { getAllChecks, mergeResults } from '../utils';

export default function dropFilteredRelatedNodes(ruleResults) {
  const checkIds = Object.values(axe._audit.checks)
    .filter(({ after }) => after === metadataFunctionMap['duplicate-id-after'])
    .map(({ id }) => id);

  for (const { nodes = [] } of ruleResults) {
    for (const checkId of checkIds) {
      dropFromNodes(nodes, checkId);
    }
  }
}

function dropFromNodes(nodes, checkId) {
  const failedNodes = nodes.filter(
    node => getFailedChecks(node, checkId).length
  );
  if (failedNodes.length < 2) {
    return;
  }

  const [{ nodes: sortedNodes }] = mergeResults([
    { results: [{ nodes: [...failedNodes] }] }
  ]);
  const kept = new Set([
    ...getFirstPerId(failedNodes, checkId),
    ...getFirstPerId(sortedNodes, checkId)
  ]);
  for (const node of failedNodes) {
    for (const checkResult of getFailedChecks(node, checkId)) {
      if (!kept.has(checkResult)) {
        checkResult.relatedNodes = [];
      }
    }
  }
}

function getFailedChecks(node, checkId) {
  return getAllChecks(node).filter(
    ({ id, relatedNodes }) => id === checkId && relatedNodes?.length
  );
}

function getFirstPerId(nodes, checkId) {
  const ids = new Set();
  return nodes
    .flatMap(node => getFailedChecks(node, checkId))
    .filter(({ data }) => {
      const id = data?.id ?? data;
      if (typeof id !== 'string') {
        return true;
      }
      return !ids.has(id) && ids.add(id);
    });
}
