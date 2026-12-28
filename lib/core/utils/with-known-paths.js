import cache from '../base/cache';

export default function withKnownPaths(serialize) {
  if (cache.get('knownPaths')) {
    return serialize();
  }
  cache.set('knownPaths', {
    ancestries: new Map(),
    xpaths: new Map(),
    uniqueIds: new Map(),
    counts: new Map()
  });
  try {
    return serialize();
  } finally {
    cache.set('knownPaths', undefined);
  }
}
