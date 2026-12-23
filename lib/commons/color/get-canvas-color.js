import Color from './color';
import { memoizeDuringRun } from '../../core/utils/memoize';

const getCanvasColorString = memoizeDuringRun(
  function getCanvasColorStringMemoized() {
    const html = document.documentElement;
    const style = window.getComputedStyle(html);
    let animation;

    try {
      animation = html.animate(
        { columnRuleColor: ['Canvas', 'CanvasText'] },
        { duration: 1000, fill: 'both' }
      );
      animation.pause();
      const canvasColor = style.getPropertyValue('column-rule-color');
      animation.currentTime = 1000;
      const isAnimated =
        style.getPropertyValue('column-rule-color') !== canvasColor;
      return isAnimated ? canvasColor : null;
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
