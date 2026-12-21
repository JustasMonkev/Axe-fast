/**
 * Whether a node result ends up in the `passes` group, @see aggregateChecks
 * @param {Object} nodeResult with unprocessed `any`, `all` and `none` checks
 * @return {Boolean}
 */
export function isPassingNode({ any, all, none }) {
  return (
    all.every(({ result }) => result === true) &&
    none.every(({ result }) => result === false) &&
    (!any.length || any.some(({ result }) => result === true))
  );
}

/**
 * Remove all but the first passing node of a rule. Only valid when the reporter
 * truncates `passes`, @see processAggregate
 * @param {RuleResult} ruleResult with nodes in their final order
 */
export default function dropExtraPasses(ruleResult) {
  let hasPass = false;
  ruleResult.nodes = ruleResult.nodes.filter(nodeResult => {
    if (!isPassingNode(nodeResult)) {
      return true;
    }
    const isFirst = !hasPass;
    hasPass = true;
    return isFirst;
  });
}
