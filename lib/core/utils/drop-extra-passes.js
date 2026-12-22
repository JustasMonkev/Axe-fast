export function isPassingNode({ any, all, none }) {
  return (
    all.every(({ result }) => result === true) &&
    none.every(({ result }) => result === false) &&
    (!any.length || any.some(({ result }) => result === true))
  );
}

export default function dropExtraPasses(ruleResult) {
  const firstPass = ruleResult.nodes.find(isPassingNode);
  ruleResult.nodes = ruleResult.nodes.filter(
    nodeResult => nodeResult === firstPass || !isPassingNode(nodeResult)
  );
}
