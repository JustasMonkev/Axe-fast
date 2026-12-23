import cache from '../base/cache';
import { memoize } from '../imports';

// FYI: memoize does not always play nice with esbuild
// and sometimes is built out of order.
// See: https://github.com/evanw/esbuild/issues/1433
//
// To get around this, you may need to import this
// file directly in the file you want to memoize.
//
// For example:
// import memoize from '../../core/utils/memoize';
// vs
// import memoize from '../../core/utils';

/**
 * Memoize a function.
 * @method memoize
 * @memberof axe.utils
 * @param {Function} fn Function to memoize
 * @param {Object} [options] Pass `{ primitive: true }` to key arguments on their string form
 * @return {Function}
 */
// TODO: es-modules._memoziedFns
axe._memoizedFns = [];
function memoizeImplementation(fn, options) {
  // keep track of each function that is memoized so it can be cleared at
  // the end of a run. each memoized function has its own cache, so there is
  // no method to clear all memoized caches. instead, we have to clear each
  // individual memoized function ourselves.
  const memoized = options?.primitive
    ? memoizeByNode(fn, memoize(fn, options))
    : memoize(fn);
  axe._memoizedFns.push(memoized);
  return memoized;
}

export default memoizeImplementation;

let clearCount = 0;
let slotCount = 0;

function memoizeByNode(fn, memoizedByKey) {
  if (fn.length > 2) {
    return memoizedByKey;
  }
  const hasFlag = fn.length === 2;
  let slot;

  function memoized(node, flag, ...rest) {
    if (
      node?._uid === undefined ||
      (hasFlag && flag !== undefined && typeof flag !== 'boolean')
    ) {
      return memoizedByKey(node, flag, ...rest);
    }

    if (node._clearCount !== clearCount) {
      node._clearCount = clearCount;
      node._results = [];
    }
    if (slot === undefined) {
      slot = slotCount;
      slotCount += hasFlag ? 3 : 1;
    }

    const results = node._results;
    const index = hasFlag && flag !== undefined ? slot + (flag ? 1 : 2) : slot;
    let result = results[index];
    if (result === undefined && !(index in results)) {
      result = fn(node, flag, ...rest);
      results[index] = result;
    }
    return result;
  }

  memoized.clear = () => {
    memoizedByKey.clear();
    clearCount++;
  };
  return memoized;
}

export function memoizeDuringRun(fn) {
  const memoized = memoizeByNode(fn, memoize(fn));
  axe._memoizedFns.push(memoized);
  return (...args) =>
    cache.get('isRunning') ? memoized(...args) : fn(...args);
}
