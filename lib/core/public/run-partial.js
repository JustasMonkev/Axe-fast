import Context from '../base/context';
import cache from '../base/cache';
import teardown from './teardown';
import {
  nodeSerializer,
  getSelectorData,
  assert,
  getEnvironmentData,
  performanceTimer
} from '../utils';
import dropFilteredRelatedNodes from '../base/drop-filtered-related-nodes';
import normalizeRunParams from './run/normalize-run-params';
import observeSelectorTree from './run/observe-selector-tree';

export default function runPartial(...args) {
  const { options, context } = normalizeRunParams(args);
  assert(axe._audit, 'Axe is not configured. Audit is missing.');
  assert(
    !axe._running,
    'Axe is already running. Use `await axe.run()` to wait ' +
      'for the previous run to finish before starting a new run.'
  );

  const hasFreshTree = !axe._tree;
  const contextObj = new Context(context, axe._tree);
  axe._tree = contextObj.flatTree;
  axe._selectorData = getSelectorData(contextObj.flatTree, {
    reusedTree: !hasFreshTree
  });
  axe._running = true;
  cache.set('isPartialRun', hasFreshTree);
  observeSelectorTree(axe._selectorData);

  // Even in the top frame, we don't support this with runPartial
  options.elementRef = false;

  return (
    new Promise((res, rej) => {
      if (options.performanceTimer) {
        performanceTimer.auditStart();
      }

      axe._audit.run(contextObj, options, res, rej);
    })
      .then(results => {
        if (options.performanceTimer) {
          performanceTimer.auditEnd();
        }

        dropFilteredRelatedNodes(results);
        results = nodeSerializer.mapRawResults(results);
        const frames = contextObj.frames.map(({ node }) => {
          return nodeSerializer.toSpec(node);
        });
        let environmentData;
        if (contextObj.initiator) {
          environmentData = getEnvironmentData();
        }
        axe._running = false;
        teardown();
        return { results, frames, environmentData };
      })
      // Avoid .finally() to deal with Mocha 9 + IE issues
      .catch(err => {
        axe._running = false;
        teardown();
        return Promise.reject(err);
      })
  );
}
