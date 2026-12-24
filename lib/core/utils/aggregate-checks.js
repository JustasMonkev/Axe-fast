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
    all: nodeResult.all.reduce((a, b) => Math.max(a, getPriority(b)), 0),
    none: nodeResult.none.reduce(
      (a, b) => Math.max(a, getPriority(b, 'none')),
      0
    ),
    // get the lowest passing of 'any' defaulting
    // to 0 by wrapping around 4 to 0 (inapplicable)
    any: nodeResult.any.reduce((a, b) => Math.min(a, getPriority(b)), 4) % 4
  };
  const priority = Math.max(priorities.all, priorities.none, priorities.any);

  // Of each type, filter out all results not matching the final priority
  const impacts = [];
  checkTypes.forEach(type => {
    nodeResult[type] =
      priorities[type] === priority
        ? nodeResult[type]
            .filter(check => getPriority(check, type) === priority)
            .map(omitResult)
        : [];
    nodeResult[type].forEach(check => impacts.push(check.impact));
  });

  // for failed nodes, define the impact
  if ([CANTTELL_PRIO, FAIL_PRIO].includes(priority)) {
    nodeResult.impact = aggregate(constants.impact, impacts);
  } else {
    nodeResult.impact = null;
  }

  // Convert the index to a result string value
  nodeResult.result = constants.results[priority];

  return nodeResult;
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
