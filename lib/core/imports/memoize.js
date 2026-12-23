export default function memoize(fn, { primitive = false } = {}) {
  const { length } = fn;
  let results = new Map();

  function toKey(arg) {
    return primitive &&
      arg !== undefined &&
      arg !== null &&
      arg._uid === undefined
      ? arg.toString()
      : arg;
  }

  function memoized() {
    let map = results;
    for (let i = length - 1; i > 0; i--) {
      const key = toKey(arguments[i]);
      let next = map.get(key);
      if (!next) {
        next = new Map();
        map.set(key, next);
      }
      map = next;
    }

    const key = length > 0 ? toKey(arguments[0]) : undefined;
    let result = map.get(key);
    if (result === undefined && !map.has(key)) {
      result = fn.apply(this, arguments);
      map.set(key, result);
    }
    return result;
  }

  memoized.clear = () => {
    results = new Map();
  };
  return memoized;
}
