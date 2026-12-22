function landmarkIsUniqueAfter(results) {
  const uniqueLandmarks = [];

  // filter out landmark elements that share the same role and accessible text
  // so every non-unique landmark isn't reported as a failure (just the first)
  const filteredResults = results.filter(currentResult => {
    const findMatch = someResult => {
      return (
        currentResult.data.role === someResult.data.role &&
        currentResult.data.accessibleText === someResult.data.accessibleText
      );
    };

    const { contentHash } = currentResult.data;
    if (
      contentHash &&
      results
        .filter(findMatch)
        .every(({ data }) => data.contentHash === contentHash)
    ) {
      currentResult.relatedNodes = [];
      return true;
    }

    const matchedResult = uniqueLandmarks.find(findMatch);
    if (matchedResult) {
      matchedResult.result = false;
      matchedResult.relatedNodes.push(currentResult.relatedNodes[0]);
      return false;
    }

    uniqueLandmarks.push(currentResult);
    currentResult.relatedNodes = [];
    return true;
  });

  results.forEach(({ data }) => delete data.contentHash);
  return filteredResults;
}

export default landmarkIsUniqueAfter;
