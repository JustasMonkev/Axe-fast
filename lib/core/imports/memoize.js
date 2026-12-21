/**
 * Cache the results of a function by its declared (`fn.length`) arguments.
 *
 * Results are kept in nested Maps, outermost for the last argument and
 * innermost for the first. The first argument is usually one of many nodes and
 * the others one of a few values, so this order needs the fewest Maps.
 * @param {Function} fn Function to memoize
 * @param {Object} [options]
 * @param {Boolean} [options.primitive=false] Key arguments on their string form, instead of on their identity
 * @return {Function} Memoized function, with a `clear` method to empty its cache
 */
export default function memoize(fn, { primitive = false } = {}) {
  const { length } = fn;
  let results = new Map();

  function toKey(arg) {
    return primitive && arg !== undefined && arg !== null
      ? arg.toString()
      : arg;
  }

  function memoized() {
    let map = results;
    for (let i = length - 1; i > 0; i--) {
      const key = toKey(arguments[i]);
      if (!map.has(key)) {
        map.set(key, new Map());
      }
      map = map.get(key);
    }

    const key = length > 0 ? toKey(arguments[0]) : undefined;
    if (!map.has(key)) {
      map.set(key, fn.apply(this, arguments));
    }
    return map.get(key);
  }

  memoized.clear = () => {
    results = new Map();
  };
  return memoized;
}
