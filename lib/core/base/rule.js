import metadataFunctionMap from './metadata-function-map';
import { createExecutionContext } from './check';
import cache from './cache';
import RuleResult from './rule-result';
import {
  performanceTimer,
  getAllChecks,
  getCheckOption,
  queue,
  DqElement,
  select,
  assert,
  RuleError
} from '../utils';
import { isPassingNode } from '../utils/drop-extra-passes';
import isVisibleToScreenReaders, {
  isInHiddenTree
} from '../../commons/dom/is-visible-to-screenreader';
import { canGridAddOwned } from '../../commons/aria/get-owners';
import constants from '../constants';
import log from '../log';

const checkTypes = ['any', 'all', 'none'];

export default function Rule(spec, parentAudit) {
  this._audit = parentAudit;

  /**
   * The code, or string ID of the rule
   * @type {String}
   */
  this.id = spec.id;

  /**
   * Selector that this rule applies to
   * @type {String}
   */
  this.selector = spec.selector || '*';

  /**
   * Impact of the rule (optional)
   * @type {"minor" | "moderate" | "serious" | "critical"}
   */
  if (spec.impact) {
    assert(
      constants.impact.includes(spec.impact),
      `Impact ${spec.impact} is not a valid impact`
    );
    this.impact = spec.impact;
  }

  /**
   * Whether to exclude hiddden elements form analysis.  Defaults to true.
   * @type {Boolean}
   */
  this.excludeHidden =
    typeof spec.excludeHidden === 'boolean' ? spec.excludeHidden : true;

  /**
   * Flag to enable or disable rule
   * @type {Boolean}
   */
  this.enabled = typeof spec.enabled === 'boolean' ? spec.enabled : true;

  /**
   * Denotes if the rule should be run if Context is not an entire page AND whether
   * the Rule should be satisified regardless of Node
   * @type {Boolean}
   */
  this.pageLevel = typeof spec.pageLevel === 'boolean' ? spec.pageLevel : false;

  /**
   * Flag to force the rule to return as needs review rather than a violation if any of the checks fail.
   * @type {Boolean}
   */
  this.reviewOnFail =
    typeof spec.reviewOnFail === 'boolean' ? spec.reviewOnFail : false;

  /**
   * Checks that any may return true to satisfy rule
   * @type {Array}
   */
  this.any = spec.any || [];

  /**
   * Checks that must all return true to satisfy rule
   * @type {Array}
   */
  this.all = spec.all || [];

  /**
   * Checks that none may return true to satisfy rule
   * @type {Array}
   */
  this.none = spec.none || [];

  /**
   * Tags associated to this rule
   * @type {Array}
   */
  this.tags = spec.tags || [];

  /**
   * Preload necessary for this rule
   */
  this.preload = spec.preload ? true : false;

  /**
   * IDs of ACT rules the axe-core rule maps to
   * @type {Array|undefined}
   */
  this.actIds = spec.actIds;

  if (spec.matches) {
    /**
     * Optional function to test if rule should be run against a node, overrides Rule#matches
     * @type {Function}
     */
    this.matches = createExecutionContext(spec.matches);
  }
  this.canMatchHidden = canMatchHidden(spec.matches);
}

/**
 * Optionally test each node against a `matches` function to determine if the rule should run against
 * a given node.  Defaults to `true`.
 * @return {Boolean}    Whether the rule should run
 */
Rule.prototype.matches = function matches() {
  return true;
};

/**
 * Selects `HTMLElement`s based on configured selector
 * @param  {Context} context The resolved Context object
 * @param  {Mixed}   options Options specific to this rule
 * @return {Array}           All matching `HTMLElement`s
 */
Rule.prototype.gather = function gather(context, options = {}) {
  const markStart = 'mark_gather_start_' + this.id;
  const markEnd = 'mark_gather_end_' + this.id;
  const markHiddenStart = 'mark_isVisibleToScreenReaders_start_' + this.id;
  const markHiddenEnd = 'mark_isVisibleToScreenReaders_end_' + this.id;

  if (options.performanceTimer) {
    performanceTimer.mark(markStart);
  }

  let elements = select(this.selector, context);
  if (this.excludeHidden) {
    if (options.performanceTimer) {
      performanceTimer.mark(markHiddenStart);
    }

    elements = filterVisible(elements);

    if (options.performanceTimer) {
      performanceTimer.mark(markHiddenEnd);
      performanceTimer.measure(
        'rule_' + this.id + '#gather_axe.utils.isVisibleToScreenReaders',
        markHiddenStart,
        markHiddenEnd
      );
    }
  }

  if (options.performanceTimer) {
    performanceTimer.mark(markEnd);
    performanceTimer.measure('rule_' + this.id + '#gather', markStart, markEnd);
  }

  return elements;
};

function filterVisible(elements) {
  return cacheByList('visibleElements', elements, () =>
    elements.filter(element => isVisibleToScreenReaders(element))
  );
}

/**
 * `select` returns the same list for each rule with the same selector
 */
function cacheByList(key, elements, create) {
  if (!axe._selectCache || !cache.get('isRunning')) {
    return create();
  }

  const lists = cache.get(key, () => new Map());
  if (!lists.has(elements)) {
    lists.set(elements, create());
  }
  return lists.get(elements);
}

/**
 * List the checks of a rule with their options, which are the same for each node.
 */
Rule.prototype.getChecks = function getChecks(options) {
  return checkTypes.flatMap(type =>
    this[type].map(c => {
      const check = this._audit.checks[c.id || c];
      const option = getCheckOption(check, this.id, options);
      if (check.usesBuiltInEvaluate) {
        option.merged = check.getOptions(option.options);
      }
      return { type, check, option };
    })
  );
};

Rule.prototype.runChecks = function runChecks(
  checks,
  node,
  context,
  resolve,
  reject
) {
  const results = [];
  let remaining = checks.length;
  let hasFailed = false;

  for (let i = 0; i < checks.length && !hasFailed; i++) {
    const { check, option } = checks[i];
    check.run(
      node,
      option,
      context,
      result => {
        results[i] = result;
        remaining--;
        if (!remaining) {
          resolve(getResult(checks, results));
        }
      },
      error => {
        hasFailed = true;
        reject(
          new RuleError({
            ruleId: this.id,
            method: `${check.id}#evaluate`,
            errorNode: new DqElement(node),
            error
          })
        );
      }
    );
  }

  if (!checks.length) {
    resolve(null);
  }
};

/**
 * Runs the Rule's `evaluate` function
 * @param  {Context}   context  The resolved Context object
 * @param  {Mixed}   options  Options specific to this rule
 * @param  {Function} callback Function to call when evaluate is complete; receives a RuleResult instance
 */
Rule.prototype.run = function run(context, options = {}, resolve, reject) {
  if (options.performanceTimer) {
    this._trackPerformance();
  }

  const q = queue();
  const ruleResult = new RuleResult(this);
  let checks;
  const firstPassOnly =
    cache.get('firstPassOnly') &&
    !this.pageLevel &&
    !findAfterChecks(this).length;
  let firstPass;
  let nodes;

  try {
    // Matches throws an error when it lacks support for document methods
    nodes = this.gatherAndMatchNodes(context, options);
  } catch (error) {
    reject(error);
    return;
  }

  if (options.performanceTimer) {
    this._logGatherPerformance(nodes);
  }

  nodes.forEach(node => {
    q.defer((resolveNode, rejectNode) => {
      checks ??= this.getChecks(options);
      const onResult = result => {
        if (result && firstPassOnly && isPassingNode(result)) {
          if (!firstPass || node.nodeIndex < firstPass.node.nodeIndex) {
            firstPass = { node, result };
          }
        } else if (result) {
          result.node = new DqElement(node);
          ruleResult.nodes.push(result);

          // mark rule as incomplete rather than failure for rules with reviewOnFail
          if (this.reviewOnFail) {
            markForReview(result);
          }
        }
        resolveNode();
      };
      this.runChecks(checks, node, context, onResult, rejectNode);
    });
  });

  q.then(() => {
    if (firstPass) {
      firstPass.result.node = new DqElement(firstPass.node);
      ruleResult.nodes.push(firstPass.result);
    }
    if (options.performanceTimer) {
      this._logRulePerformance();
    }
    // Defer the rule's execution to prevent "unresponsive script" warnings.
    // See https://github.com/dequelabs/axe-core/pull/1172 for discussion and details.
    setTimeout(() => {
      resolve(ruleResult);
    }, 0);
  }).catch(error => {
    if (options.performanceTimer) {
      this._logRulePerformance();
    }
    reject(error);
  });
};

/**
 * Runs the Rule's `evaluate` function synchronously
 * @param  {Context}   context  The resolved Context object
 * @param  {Mixed}   options  Options specific to this rule
 */
Rule.prototype.runSync = function runSync(context, options = {}) {
  if (options.performanceTimer) {
    this._trackPerformance();
  }

  const ruleResult = new RuleResult(this);
  const nodes = this.gatherAndMatchNodes(context, options);
  if (options.performanceTimer) {
    this._logGatherPerformance(nodes);
  }

  const checks = nodes.length ? this.getChecks(options) : [];
  nodes.forEach(node => {
    const results = checks.map(({ check, option }) =>
      check.runSync(node, option, context)
    );

    const result = getResult(checks, results);
    if (result) {
      result.node = node.actualNode ? new DqElement(node) : null;
      ruleResult.nodes.push(result);

      // mark rule as incomplete rather than failure for rules with reviewOnFail
      if (this.reviewOnFail) {
        markForReview(result);
      }
    }
  });

  if (options.performanceTimer) {
    this._logRulePerformance();
  }

  return ruleResult;
};

/**
 * Add performance tracking properties to the rule
 * @private
 */
Rule.prototype._trackPerformance = function _trackPerformance() {
  this._markStart = 'mark_rule_start_' + this.id;
  this._markEnd = 'mark_rule_end_' + this.id;
  this._markChecksStart = 'mark_runchecks_start_' + this.id;
  this._markChecksEnd = 'mark_runchecks_end_' + this.id;
};

/**
 * Log performance of rule.gather
 * @private
 * @param {Rule} rule The rule to log
 * @param {Array} nodes Result of rule.gather
 */
Rule.prototype._logGatherPerformance = function _logGatherPerformance(nodes) {
  log(
    `gather for ${this.id} (${nodes.length} nodes): ${performanceTimer.timeElapsed()}ms`
  );
  performanceTimer.mark(this._markChecksStart);
};

/**
 * Log performance of the rule
 * @private
 * @param {Rule} rule The rule to log
 */
Rule.prototype._logRulePerformance = function _logRulePerformance() {
  performanceTimer.mark(this._markChecksEnd);
  performanceTimer.mark(this._markEnd);
  performanceTimer.measure(
    'runchecks_' + this.id,
    this._markChecksStart,
    this._markChecksEnd
  );

  performanceTimer.measure('rule_' + this.id, this._markStart, this._markEnd);
};

/**
 * Group the results by type and return them if a check has a result
 * @private
 * @param {Array} checks   Array of each check with its type
 * @param {Array} results  Array of each check result
 * @returns {Object|null}
 */
function getResult(checks, results) {
  const nodeResult = { any: [], all: [], none: [] };
  let hasResults = false;
  for (let i = 0; i < results.length; i++) {
    if (results[i]) {
      nodeResult[checks[i].type].push(results[i]);
      hasResults = true;
    }
  }
  return hasResults ? nodeResult : null;
}

function markForReview(nodeResult) {
  checkTypes.forEach(type => {
    const failure = type === 'none';
    nodeResult[type].forEach(checkResult => {
      if (checkResult.result === failure) {
        checkResult.result = undefined;
      }
    });
  });
}

/**
 * Selects `HTMLElement`s based on configured selector and filters them based on
 * the rules matches function
 * @param  {Rule} rule The rule to check for after checks
 * @param  {Context} context The resolved Context object
 * @param  {Mixed}   options Options specific to this rule
 * @return {Array}           All matching `HTMLElement`s
 */
Rule.prototype.gatherAndMatchNodes = function gatherAndMatchNodes(
  context,
  options
) {
  if (
    this.canMatchHidden &&
    this.excludeHidden &&
    this.selector.startsWith('*') &&
    !options.performanceTimer &&
    !canGridAddOwned()
  ) {
    return matchBeforeVisibility(this, context);
  }

  const markMatchesStart = 'mark_matches_start_' + this.id;
  const markMatchesEnd = 'mark_matches_end_' + this.id;

  let nodes = this.gather(context, options);

  if (options.performanceTimer) {
    performanceTimer.mark(markMatchesStart);
  }

  nodes = nodes.filter(node => {
    try {
      return this.matches(node.actualNode, node, context);
    } catch (error) {
      throw createMatchesError(this, node, error);
    }
  });

  if (options.performanceTimer) {
    performanceTimer.mark(markMatchesEnd);
    performanceTimer.measure(
      'rule_' + this.id + '#matches',
      markMatchesStart,
      markMatchesEnd
    );
  }

  return nodes;
};

/**
 * Icon fonts are detected by the texts that color-contrast-matches has seen,
 * and matches functions of others may not expect hidden elements.
 */
function canMatchHidden(matches) {
  return !!metadataFunctionMap[matches] && matches !== 'color-contrast-matches';
}

/**
 * Few elements match a rule that looks at all elements. Asking only for the
 * visibility of those avoids reading the styles of the whole page.
 */
function matchBeforeVisibility(rule, context) {
  const elements = select(rule.selector, context);
  const cacheKey = cache.get('hasGrownTree') ? 'lateMatches' : 'ruleMatches';
  const matches = cacheByList(cacheKey, elements, () => new Map());
  if (matches.has(rule.matches)) {
    return matches.get(rule.matches);
  }

  const matchedNodes = cacheByList('displayedElements', elements, () =>
    elements.filter(
      node => node.props.nodeName === 'area' || !isInHiddenTree(node)
    )
  ).filter(node => {
    try {
      return (
        rule.matches(node.actualNode, node, context) &&
        isVisibleToScreenReaders(node)
      );
    } catch (error) {
      if (!isVisibleToScreenReaders(node)) {
        return false;
      }
      throw createMatchesError(rule, node, error);
    }
  });
  matches.set(rule.matches, matchedNodes);
  return matchedNodes;
}

function createMatchesError(rule, node, error) {
  return new RuleError({
    ruleId: rule.id,
    method: `#matches`,
    errorNode: new DqElement(node),
    error
  });
}

/**
 * Iterates the rule's Checks looking for ones that have an after function
 * @private
 * @param  {Rule} rule The rule to check for after checks
 * @return {Array}      Checks that have an after function
 */
function findAfterChecks(rule) {
  return getAllChecks(rule)
    .map(c => {
      const check = rule._audit.checks[c.id || c];
      return check && typeof check.after === 'function' ? check : null;
    })
    .filter(Boolean);
}

/**
 * Finds and collates all results for a given Check on a specific Rule
 * @private
 * @param  {Array} nodes RuleResult#nodes; array of 'detail' objects
 * @param  {String} checkID The ID of the Check to find
 * @return {Array}         Matching CheckResults
 */
function findCheckResults(nodes, checkID) {
  const checkResults = [];
  for (const nodeResult of nodes) {
    for (const type of checkTypes) {
      for (const checkResult of nodeResult[type] || []) {
        if (checkResult.id === checkID) {
          checkResult.node = nodeResult.node;
          checkResults.push(checkResult);
        }
      }
    }
  }
  return checkResults;
}

function filterChecks(checks) {
  for (const check of checks) {
    if (check.filtered === true) {
      return checks.filter(({ filtered }) => filtered !== true);
    }
  }
  return checks;
}

function sanitizeNodes(result) {
  let nodes = result.nodes.filter(detail => {
    detail.any = filterChecks(detail.any);
    detail.all = filterChecks(detail.all);
    detail.none = filterChecks(detail.none);
    return detail.any.length + detail.all.length + detail.none.length > 0;
  });

  if (result.pageLevel && nodes.length) {
    nodes = [
      nodes.reduce((a, b) => {
        if (a) {
          checkTypes.forEach(type => {
            a[type].push.apply(a[type], b[type]);
          });
          return a;
        }
      })
    ];
  }
  return nodes;
}

/**
 * Runs all of the Rule's Check#after methods
 * @param  {RuleResult} result  The "pre-after" RuleResult
 * @param  {Mixed} options Options specific to the rule
 * @return {RuleResult}         The RuleResult as filtered by after functions
 */
Rule.prototype.after = function after(result, options) {
  const afterChecks = findAfterChecks(this);
  afterChecks.forEach(check => {
    const beforeResults = findCheckResults(result.nodes, check.id);
    const checkOption = getCheckOption(check, this.id, options);
    let afterResults;
    try {
      afterResults = check.after(beforeResults, checkOption.options);
    } catch (error) {
      throw new RuleError({
        ruleId: this.id,
        method: `${check.id}#after`,
        errorNode: result.nodes?.[0]?.node,
        error
      });
    }

    if (this.reviewOnFail) {
      afterResults.forEach(checkResult => {
        const changeAnyAllResults =
          (this.any.includes(checkResult.id) ||
            this.all.includes(checkResult.id)) &&
          checkResult.result === false;
        const changeNoneResult =
          this.none.includes(checkResult.id) && checkResult.result === true;

        if (changeAnyAllResults || changeNoneResult) {
          checkResult.result = undefined;
        }
      });
    }

    const remainingResults = new Set(afterResults);
    beforeResults.forEach(item => {
      // only add the node property for the check.after so we can
      // look at which iframe a check result came from, but we don't
      // want it for the final results object
      delete item.node;
      if (!remainingResults.has(item)) {
        item.filtered = true;
      }
    });
  });

  result.nodes = sanitizeNodes(result);
  return result;
};

/**
 * Reconfigure a rule after it has been added
 * @param {Object} spec - the attributes to be reconfigured
 */
Rule.prototype.configure = function configure(spec) {
  /*eslint no-eval:0 */

  if (spec.hasOwnProperty('selector')) {
    this.selector = spec.selector;
  }

  if (spec.hasOwnProperty('excludeHidden')) {
    this.excludeHidden =
      typeof spec.excludeHidden === 'boolean' ? spec.excludeHidden : true;
  }

  if (spec.hasOwnProperty('enabled')) {
    this.enabled = typeof spec.enabled === 'boolean' ? spec.enabled : true;
  }

  if (spec.hasOwnProperty('pageLevel')) {
    this.pageLevel =
      typeof spec.pageLevel === 'boolean' ? spec.pageLevel : false;
  }

  if (spec.hasOwnProperty('reviewOnFail')) {
    this.reviewOnFail =
      typeof spec.reviewOnFail === 'boolean' ? spec.reviewOnFail : false;
  }

  if (spec.hasOwnProperty('any')) {
    this.any = spec.any;
  }

  if (spec.hasOwnProperty('all')) {
    this.all = spec.all;
  }

  if (spec.hasOwnProperty('none')) {
    this.none = spec.none;
  }

  if (spec.hasOwnProperty('tags')) {
    this.tags = spec.tags;
  }

  if (spec.hasOwnProperty('actIds')) {
    this.actIds = spec.actIds;
  }

  if (spec.hasOwnProperty('matches')) {
    this.matches = createExecutionContext(spec.matches);
    this.canMatchHidden = canMatchHidden(spec.matches);
  }

  if (spec.impact) {
    assert(
      constants.impact.includes(spec.impact),
      `Impact ${spec.impact} is not a valid impact`
    );
    this.impact = spec.impact;
  }
};
