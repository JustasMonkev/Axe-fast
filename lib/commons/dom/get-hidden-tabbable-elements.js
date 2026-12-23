import isVisibleToScreenReaders from './is-visible-to-screenreader';

export default function getHiddenTabbableElements(vNode) {
  const { tabbableElements } = vNode;
  if (!tabbableElements || isVisibleToScreenReaders(vNode)) {
    return tabbableElements;
  }

  return tabbableElements.filter(
    tabbable => !isVisibleToScreenReaders(tabbable)
  );
}
