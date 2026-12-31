export default function observeSelectorTree(data) {
  let observer;
  function stop() {
    data._treeObserver = null;
    observer?.disconnect?.();
  }

  try {
    observer = new window.MutationObserver(stop);
    const probe = document.createElement('i');
    observer.observe(probe, { childList: true });
    probe.appendChild(document.createElement('i'));
    if (observer.takeRecords().length !== 1) {
      return stop();
    }
    for (const root of data._rootMap.keys()) {
      observer.observe(root, { subtree: true, childList: true });
    }
    data._treeObserver = observer;
  } catch {
    stop();
  }
}
