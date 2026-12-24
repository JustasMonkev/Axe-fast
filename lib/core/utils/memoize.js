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
  const memoized = memoizeByNode(fn, memoize(fn, options));
  axe._memoizedFns.push(memoized);
  return memoized;
}

export default memoizeImplementation;

let clearCount = 0;
let slotCount = 0;

/**
 * Keep the results of a virtual node on the node, where the values of a second
 * argument, such as a flag or a pseudo element, each have their own slot.
 */
function memoizeByNode(fn, memoizedByKey) {
  const { length } = fn;
  const slots = new Map();
  let slotWithoutKey;
  let slotOfTrue;
  let hasResult = false;
  let resultWithoutNode;

  function getSlot(key) {
    if (key === undefined) {
      return (slotWithoutKey ??= slotCount++);
    }
    if (key === true) {
      return (slotOfTrue ??= slotCount++);
    }
    let slot = slots.get(key);
    if (slot === undefined) {
      slot = slotCount++;
      slots.set(key, slot);
    }
    return slot;
  }

  function memoized() {
    const node = arguments[0];
    if (node === undefined && !length) {
      if (!hasResult) {
        resultWithoutNode = fn.apply(this, arguments);
        hasResult = true;
      }
      return resultWithoutNode;
    }

    const key = length > 1 ? arguments[1] : undefined;
    if (
      node?._uid === undefined ||
      (key !== undefined &&
        typeof key !== 'boolean' &&
        typeof key !== 'string') ||
      (length > 2 && (length > 3 || arguments[2] !== undefined))
    ) {
      return memoizedByKey.apply(this, arguments);
    }

    if (node._clearCount !== clearCount) {
      node._clearCount = clearCount;
      node._results = [];
    }
    const slot = getSlot(key);
    const results = node._results;
    let result = results[slot];
    if (result === undefined && !(slot in results)) {
      result = fn.apply(this, arguments);
      results[slot] = result;
    }
    return result;
  }

  memoized.clear = () => {
    memoizedByKey.clear();
    clearCount++;
    hasResult = false;
    resultWithoutNode = undefined;
  };
  return memoized;
}

export function memoizeDuringRun(fn) {
  const memoized = memoizeByNode(fn, memoize(fn));
  axe._memoizedFns.push(memoized);
  return function duringRun() {
    const run = cache.get('isRunning') ? memoized : fn;
    return run.apply(this, arguments);
  };
}

/**
 * Memoize an answer that depends on the virtual nodes of other elements. The
 * grid adds nodes for elements outside the flat tree, which changes the answer.
 */
export function memoizeByTree(fn) {
  const flatTree = memoizeDuringRun(fn);
  const grownTree = memoizeDuringRun(fn);
  return function byTree() {
    const run = cache.get('hasGrownTree') ? grownTree : flatTree;
    return run.apply(this, arguments);
  };
}
