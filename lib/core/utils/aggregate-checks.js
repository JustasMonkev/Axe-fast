import constants from '../constants';
import aggregate from './aggregate';

const { CANTTELL_PRIO, FAIL_PRIO, PASS_PRIO } = constants;
const checkTypes = ['any', 'all', 'none'];

/**
 * map a result value to a priority
 */
function getPriority({ result }, type) {
  if (result !== true && result !== false) {
    return CANTTELL_PRIO;
  }
  // none-type checks should pass when result is false rather than true.
  return result === (type !== 'none') ? PASS_PRIO : FAIL_PRIO;
}

function aggregateChecks(nodeResOriginal) {
  // Create a copy
  const nodeResult = Object.assign({}, nodeResOriginal);

  // Find the result with the highest priority
  const priorities = {
    all: getHighestPriority(nodeResult.all, 'all'),
    none: getHighestPriority(nodeResult.none, 'none'),
    // get the lowest passing of 'any' defaulting
    // to 0 by wrapping around 4 to 0 (inapplicable)
    any: getLowestPriority(nodeResult.any) % 4
  };
  const priority = Math.max(priorities.all, priorities.none, priorities.any);

  // Of each type, filter out all results not matching the final priority
  for (const type of checkTypes) {
    nodeResult[type] =
      priorities[type] === priority
        ? pickChecks(nodeResult[type], type, priority)
        : [];
  }

  // for failed nodes, define the impact
  if ([CANTTELL_PRIO, FAIL_PRIO].includes(priority)) {
    const checks = checkTypes.flatMap(type => nodeResult[type]);
    nodeResult.impact = aggregate(
      constants.impact,
      checks.map(check => check.impact)
    );
  } else {
    nodeResult.impact = null;
  }

  // Convert the index to a result string value
  nodeResult.result = constants.results[priority];

  return nodeResult;
}

function getHighestPriority(checks, type) {
  let highest = 0;
  for (const check of checks) {
    highest = Math.max(highest, getPriority(check, type));
  }
  return highest;
}

function getLowestPriority(checks) {
  let lowest = 4;
  for (const check of checks) {
    lowest = Math.min(lowest, getPriority(check));
  }
  return lowest;
}

function pickChecks(checks, type, priority) {
  const picked = [];
  for (const check of checks) {
    if (getPriority(check, type) === priority) {
      picked.push(omitResult(check));
    }
  }
  return picked;
}

function omitResult(check) {
  const copy = Object.create(Object.getPrototypeOf(check));
  for (const key of Object.keys(check)) {
    if (key !== 'result' && key !== 'priority') {
      copy[key] = check[key];
    }
  }
  return copy;
}

export default aggregateChecks;
