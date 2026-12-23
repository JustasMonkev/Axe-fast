import incompleteData from './incomplete-data';
import { getNodeName } from '../../core/utils/native-props';

/**
 * Reports if an element has a background image or gradient
 *
 * @method elementHasImage
 * @memberof axe.commons.color
 * @private
 * @param {Element} elm
 * @param {Object|null} style
 * @param {Boolean} ignoreNodeName
 * @return {Boolean}
 */
function elementHasImage(elm, style, ignoreNodeName = false) {
  const graphicNodes = ['IMG', 'CANVAS', 'OBJECT', 'IFRAME', 'VIDEO', 'SVG'];
  const nodeName = getNodeName(elm).toUpperCase();

  if (!ignoreNodeName && graphicNodes.includes(nodeName)) {
    incompleteData.set('bgColor', 'imgNode');
    return true;
  }

  style = style || window.getComputedStyle(elm);

  const bgImageStyle = style.getPropertyValue('background-image');
  const hasBgImage = bgImageStyle !== 'none';

  if (hasBgImage) {
    const hasGradient = /gradient/.test(bgImageStyle);
    incompleteData.set('bgColor', hasGradient ? 'bgGradient' : 'bgImage');
  }

  return hasBgImage;
}

export default elementHasImage;
