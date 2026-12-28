import cache from '../base/cache';

const oddId = /^null$|[\0\ud800-\udfff]/;

/**
 * Find what belongs to an id. During a run, one index per root answers this
 * for as long as the page does not change its ids and references.
 * @method lookUpById
 * @memberof axe.utils
 * @param {Document|DocumentFragment} root
 * @param {String} id
 * @param {Function} createIndex Receives the root, returns a Map with ids as keys
 * @param {Function} search Finds the answer for this id in the page
 * @return {*} `undefined` if the index does not have the id
 */
export default function lookUpById(root, id, createIndex, search) {
  if (!cache.get('isRunning') || oddId.test(id)) {
    return search();
  }
  const index = cache.get('idIndexes', createIndexes).get(root, createIndex);
  return index ? index.get(id) : search();
}

function createIndexes() {
  const roots = new Map();
  let observer;
  let isUnchanged = false;

  function stop() {
    isUnchanged = false;
    roots.clear();
    observer?.disconnect?.();
  }

  function observe(node) {
    observer.observe(node, {
      attributeFilter: ['id', 'for', 'aria-owns'],
      childList: true,
      subtree: true
    });
  }

  function get(root, createIndex) {
    if (isUnchanged && observer.takeRecords().length) {
      stop();
    }
    if (!isUnchanged) {
      return undefined;
    }
    let indexes = roots.get(root);
    if (!indexes) {
      try {
        observe(root);
      } catch {
        stop();
        return undefined;
      }
      indexes = new Map();
      roots.set(root, indexes);
    }
    if (!indexes.has(createIndex)) {
      indexes.set(createIndex, createIndex(root));
    }
    return indexes.get(createIndex);
  }

  try {
    observer = new window.MutationObserver(stop);
    const probe = document.createElement('i');
    observe(probe);
    probe.setAttribute('id', 'probe');
    isUnchanged = observer.takeRecords().length === 1;
  } catch {
    isUnchanged = false;
  }
  return { get, stop };
}
