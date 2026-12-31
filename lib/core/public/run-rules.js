import Context from '../base/context';
import cache from '../base/cache';
import teardown from './teardown';
import { getReporter } from './reporter';
import v1Reporter from '../reporters/v1';
import v2Reporter from '../reporters/v2';
import reportUntestedFrames from './run/report-untested-frames';
import observeSelectorTree from './run/observe-selector-tree';
import {
  getSelectorData,
  queue,
  performanceTimer,
  collectResultsFromFrames,
  mergeResults,
  publishMetaData,
  finalizeRuleResult,
  dropExtraPasses
} from '../utils';
import log from '../log';

/**
 * Starts analysis on the current document and its subframes
 * @private
 * @param  {Object}   context  The `Context` specification object @see Context
 * @param  {Array}    options  Optional RuleOptions
 * @param  {Function} resolve  Called when done running rules, receives ([results : Object], teardown : Function)
 * @param  {Function} reject   Called when execution failed, receives (err : Error)
 */
export default function runRules(context, options, resolve, reject) {
  let firstPassOnly;
  try {
    context = new Context(context);
    firstPassOnly = context.initiator
      ? isPassesTruncated(options)
      : options.firstPassOnly === true;
    axe._tree = context.flatTree;
    axe._selectorData = getSelectorData(context.flatTree);
    observeSelectorTree(axe._selectorData);
  } catch (e) {
    teardown();
    return reject(e);
  }

  const q = queue();
  const audit = axe._audit;
  const untestedFrames = [];
  cache.set('firstPassOnly', firstPassOnly);
  cache.set('isRunning', true);

  if (options.performanceTimer) {
    performanceTimer.auditStart();
  }

  if (context.frames.length && options.iframes !== false) {
    q.defer((res, rej) => {
      const frameOptions = { ...options, firstPassOnly };
      const frameContext = {
        ...context,
        onUntestedFrame: (node, error) => {
          if (
            error &&
            (options.debug || error.message.startsWith('No elements found'))
          ) {
            return false;
          }
          untestedFrames.push({ node, error });
          return true;
        }
      };
      collectResultsFromFrames(
        frameContext,
        frameOptions,
        'rules',
        null,
        res,
        rej
      );
    });
  } else {
    untestedFrames.push(...context.frames);
  }
  q.defer((res, rej) => {
    audit.run(context, options, res, rej);
  });
  q.then(data => {
    try {
      if (options.performanceTimer) {
        performanceTimer.auditEnd();
      }

      reportUntestedFrames(data[data.length - 1], untestedFrames);

      // Add wrapper object so that we may use the same "merge" function for results from inside and outside frames
      let results = mergeResults(
        data.map(res => {
          return { results: res };
        })
      );

      // after should only run once, so ensure we are in the top level window
      if (context.initiator) {
        if (options.performanceTimer) {
          performanceTimer.mark('auditAfterStart');
        }
        results = audit.after(results, options);
        setFrameError(results);
        if (options.performanceTimer) {
          performanceTimer.mark('auditAfterEnd');
          performanceTimer.measure(
            'audit.after',
            'auditAfterStart',
            'auditAfterEnd'
          );
          performanceTimer.logMeasures('audit.after');
        }
        if (firstPassOnly) {
          results.forEach(dropExtraPasses);
        }
        results.forEach(publishMetaData);
        results = results.map(finalizeRuleResult);
      }
      try {
        resolve(results, teardown);
      } catch (e) {
        teardown();
        log(e);
      }
    } catch (e) {
      teardown();
      reject(e);
    }
  }).catch(e => {
    teardown();
    reject(e);
  });
}

function setFrameError(results) {
  const frameTested = results.find(({ id }) => id === 'frame-tested');
  for (const { all } of frameTested?.nodes ?? []) {
    for (const check of all) {
      if (check.hasFrameError) {
        frameTested.error ??= check.data;
        delete check.hasFrameError;
      }
    }
  }
}

function isPassesTruncated({ reporter, resultTypes }) {
  return (
    Array.isArray(resultTypes) &&
    !resultTypes.includes('passes') &&
    !!reporter &&
    [v1Reporter, v2Reporter].includes(getReporter(reporter)) &&
    !Object.values(axe._audit.data.rules).some(
      metadata =>
        Object.getPrototypeOf(metadata) !== Object.prototype ||
        Object.values(Object.getOwnPropertyDescriptors(metadata)).some(
          ({ get, value }) => get || typeof value === 'function'
        )
    )
  );
}
