import { memoizeDuringRun } from '../../core/utils/memoize';

const isForcedColorsActive = memoizeDuringRun(
  function isForcedColorsActiveMemoized() {
    return !!window.matchMedia?.('(forced-colors: active)').matches;
  }
);

export default function getOwnTextColor(vNode) {
  return (
    (!hasForcedColors(vNode) &&
      vNode.getComputedStylePropertyValue('-webkit-text-fill-color')) ||
    vNode.getComputedStylePropertyValue('color')
  );
}

export function hasForcedColors(vNode) {
  return (
    isForcedColorsActive() &&
    vNode.getComputedStylePropertyValue('forced-color-adjust') !== 'none'
  );
}
