import Color from './color';
import flattenColors from './flatten-colors';
import { memoizeDuringRun } from '../../core/utils/memoize';

const probeProperties = ['columnRuleColor', 'floodColor'];

const getCanvasColorString = memoizeDuringRun(
  function getCanvasColorStringMemoized() {
    const html = document.documentElement;
    const style = window.getComputedStyle(html);
    let animation;

    try {
      animation = html.animate(
        Object.fromEntries(
          probeProperties.map(property => [property, ['Canvas', 'CanvasText']])
        ),
        { duration: 1000, fill: 'both' }
      );
      animation.pause();
      const canvasColors = probeProperties.map(property => style[property]);
      animation.currentTime = 1000;
      return canvasColors.find(
        (color, i) => style[probeProperties[i]] !== color
      );
    } catch {
      return null;
    } finally {
      animation?.cancel?.();
    }
  }
);

export default function getCanvasColor() {
  const colorString = getCanvasColorString();
  return colorString
    ? new Color().parseString(colorString)
    : new Color(255, 255, 255, 1);
}

export function flattenOntoCanvas(color) {
  return flattenColors(color, color.alpha === 1 ? color : getCanvasColor());
}
