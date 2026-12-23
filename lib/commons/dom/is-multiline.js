import getComposedParent from './get-composed-parent';
import { callNative, getRelative } from '../../core/utils/native-props';

/**
 * Returns true if content has client rects that have no vertical overlap.
 * I.e. they are rendered on different "lines".
 * @param {Element} domNode
 * @param {number} margin (default: 2)
 * @returns {number}
 */
export default function isMultiline(domNode, margin = 2) {
  const range = getRelative(domNode, 'ownerDocument').createRange();
  range.setStart(domNode, 0);
  range.setEnd(domNode, getRelative(domNode, 'childNodes').length);
  let lastLineEnd = 0;
  let lineCount = 0;
  for (const rect of range.getClientRects()) {
    if (rect.height <= margin) {
      continue;
    }
    if (lastLineEnd > rect.top + margin) {
      lastLineEnd = Math.max(lastLineEnd, rect.bottom);
    } else if (lineCount === 0) {
      lastLineEnd = rect.bottom;
      lineCount++;
    } else {
      return true;
    }
  }
  return hasLinesOfOwnText(domNode, range, margin);
}

function hasLinesOfOwnText(domNode, range, margin) {
  const lines = [];
  for (const node of getRelative(domNode, 'childNodes')) {
    if (node.nodeType !== 3 || !node.data.trim()) {
      continue;
    }
    range.setStart(node, node.data.search(/\S/));
    range.setEnd(node, node.data.trimEnd().length);
    for (const { top, width, height } of range.getClientRects()) {
      if (height <= margin || width < 1) {
        continue;
      }
      const line = lines.find(other => Math.abs(other.height - height) < 1);
      if (!line) {
        lines.push({ top, height });
      } else if (Math.abs(line.top - top) > margin) {
        return !canShiftText(domNode);
      }
    }
  }
  return false;
}

function canShiftText(domNode) {
  const firstLetter = window.getComputedStyle(domNode, '::first-letter');
  if (
    callNative(domNode, 'closest', 'svg, math, canvas') ||
    firstLetter.verticalAlign !== 'baseline'
  ) {
    return true;
  }
  for (let node = domNode; node; node = getComposedParent(node)) {
    const style = window.getComputedStyle(node);
    if (
      style.rotate !== 'none' ||
      style.offsetPath !== 'none' ||
      isTilted(style.transform)
    ) {
      return true;
    }
  }
  return false;
}

function isTilted(transform) {
  if (transform === 'none') {
    return false;
  }
  const { m12, m13, m14 } = new window.DOMMatrixReadOnly(transform);
  return [m12, m13, m14].some(value => Math.abs(value) > 1e-6);
}
