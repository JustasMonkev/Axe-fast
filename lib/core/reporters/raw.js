import { nodeSerializer, withKnownPaths } from '../utils';

const rawReporter = (results, options, callback) => {
  if (typeof options === 'function') {
    callback = options;
    options = {};
  }

  // Guard against tests which don't pass an array as the first param here.
  if (!results || !Array.isArray(results)) {
    return callback(results);
  }

  const transformedResults = withKnownPaths(() => results.map(toRaw));

  callback(transformedResults);
};

function toRaw(result) {
  const transformedResult = { ...result };
  const types = ['passes', 'violations', 'incomplete', 'inapplicable'];
  for (const type of types) {
    transformedResult[type] = nodeSerializer.mapRawNodeResults(
      transformedResult[type]
    );
  }

  return transformedResult;
}

export default rawReporter;
