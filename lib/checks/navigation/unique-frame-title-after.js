function uniqueFrameTitleAfter(results) {
  const urls = new Map();
  results.forEach(({ data: { name, url } }) => {
    urls.set(name, [...(urls.get(name) ?? []), url]);
  });
  results.forEach(r => {
    const [url, ...otherUrls] = urls.get(r.data.name);
    r.result =
      otherUrls.length > 0 &&
      (!url || otherUrls.some(otherUrl => otherUrl !== url));
  });

  return results;
}

export default uniqueFrameTitleAfter;
