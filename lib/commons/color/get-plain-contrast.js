import Color, { getColorChannels } from './color';
import flattenColors from './flatten-colors';
import getCanvasColor from './get-canvas-color';
import getContrast from './get-contrast';
import getOwnTextColor from './get-own-text-color';

export default function getPlainContrast(vNode) {
  if (
    !vNode._hasPlainBackdrop ||
    parseFloat(
      vNode.getComputedStylePropertyValue('-webkit-text-stroke-width')
    ) !== 0
  ) {
    return null;
  }

  const { _backdrop: backdrop } = vNode;
  const contrasts = (backdrop.contrasts ??= new Map());
  const textColor = getOwnTextColor(vNode);
  let result = contrasts.get(textColor);
  if (result === undefined) {
    result = createPlainContrast(textColor, backdrop.color);
    contrasts.set(textColor, result);
  }
  return result;
}

function createPlainContrast(textColor, bgColor) {
  if (getColorChannels(textColor)?.[3] !== 1) {
    return null;
  }

  const fgColor = flattenColors(
    new Color().parseString(textColor),
    getCanvasColor()
  );
  return {
    fgColor,
    fgHex: fgColor.toHexString(),
    bgHex: bgColor.toHexString(),
    contrast: getContrast(bgColor, fgColor)
  };
}
