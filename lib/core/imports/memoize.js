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
