import { getNodeName, getRelative } from './native-props';

function areStylesSet(el, styles, stopAt) {
  const styl = window.getComputedStyle(el, null);
  if (!styl) {
    return false;
  }
  for (let i = 0; i < styles.length; ++i) {
    const att = styles[i];
    if (styl.getPropertyValue(att.property) === att.value) {
      return true;
    }
  }
  const parentNode = getRelative(el, 'parentNode');
  if (!parentNode || getNodeName(el).toUpperCase() === stopAt.toUpperCase()) {
    return false;
  }
  return areStylesSet(parentNode, styles, stopAt);
}

export default areStylesSet;
