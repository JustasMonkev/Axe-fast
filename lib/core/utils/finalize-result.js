import aggregateNodeResults from './aggregate-node-results';

/**
 * Process rule results, grouping them by outcome
 * @param ruleResult {object}
 * @return {object}
 */
export default function finalizeRuleResult(ruleResult) {
  // we don't use getRule so that this code does not throw but returns
  // the results
  const rule = axe._audit.rules.find(({ id }) => id === ruleResult.id);
  if (rule && rule.impact) {
    for (const { any, all, none } of ruleResult.nodes) {
      setImpact(any, rule.impact);
      setImpact(all, rule.impact);
      setImpact(none, rule.impact);
    }
  }

  Object.assign(ruleResult, aggregateNodeResults(ruleResult.nodes));
  delete ruleResult.nodes;

  return ruleResult;
}

function setImpact(checks, impact) {
  for (const check of checks || []) {
    check.impact = impact;
  }
}
