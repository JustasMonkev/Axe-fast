export default function ArrayFrom(items, mapFn = item => item) {
  const list = items[Symbol.iterator]
    ? items
    : Array.prototype.slice.call(items);
  return [...list].map((item, index) => mapFn(item, index));
}
