/**
 * `Array.from` for pages where prototype.js replaced the native one
 * @see https://github.com/dequelabs/axe-core/issues/4428
 */
export default function ArrayFrom(items, mapFn) {
  const array =
    typeof items[Symbol.iterator] === 'function'
      ? [...items]
      : [...Array(items.length).keys()].map(index => items[index]);
  return mapFn ? array.map((item, index) => mapFn(item, index)) : array;
}
