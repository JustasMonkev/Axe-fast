import Color from './color';

/**
 * Creates a string array of fonts for given CSSStyleDeclaration object
 * @private
 * @param {Object} style CSSStyleDeclaration object
 * @return {Array}
 */
function _getFonts(style) {
  return style
    .getPropertyValue('font-family')
    .split(/[,;]/g)
    .map(font => {
      return font.trim().toLowerCase();
    });
}

function hasVisibleBoxShadow(style) {
  const boxShadow = style.getPropertyValue('box-shadow');
  if (!boxShadow || boxShadow === 'none') {
    return false;
  }

  return boxShadow.split(/,(?![^(]*\))/).some(shadow => {
    const colorStr = shadow.match(/[a-z-]+\([^)]*\)|#[0-9a-f]+/i)?.[0];
    if (!colorStr) {
      return false;
    }

    const [x = 0, y = 0, blur = 0, spread = 0] = (
      shadow.replace(colorStr, '').match(/-?[\d.]+/g) ?? []
    ).map(parseFloat);
    if (Math.max(Math.abs(x), Math.abs(y)) + blur + spread <= 0) {
      return false;
    }

    const color = new Color();
    try {
      color.parseString(colorStr);
    } catch {
      return false;
    }
    return color.alpha !== 0;
  });
}

export function hasVisibleBox(nodeStyle) {
  // Check if the link has a background
  if (nodeStyle.getPropertyValue('background-image') !== 'none') {
    return true;
  }

  // Check if the link has a border or outline
  const hasBorder = ['border-bottom', 'border-top', 'outline'].reduce(
    (result, edge) => {
      const borderClr = new Color();
      borderClr.parseString(nodeStyle.getPropertyValue(edge + '-color'));

      // Check if a border/outline was specified
      return (
        result ||
        // or if the current border edge / outline
        (nodeStyle.getPropertyValue(edge + '-style') !== 'none' &&
          parseFloat(nodeStyle.getPropertyValue(edge + '-width')) > 0 &&
          borderClr.alpha !== 0)
      );
    },
    false
  );

  return hasBorder || hasVisibleBoxShadow(nodeStyle);
}

/**
 * Determine if the text content of two nodes is styled in a way that they can be distinguished without relying on color
 * @method elementIsDistinct
 * @memberof axe.commons.color
 * @instance
 * @param  {HTMLElement} node The element to check
 * @param  {HTMLElement} ancestorNode The ancestor node element to check
 * @return {Boolean}
 */
function elementIsDistinct(node, ancestorNode) {
  const nodeStyle = window.getComputedStyle(node);

  if (hasVisibleBox(nodeStyle)) {
    return true;
  }

  const parentStyle = window.getComputedStyle(ancestorNode);
  // Compare fonts
  if (_getFonts(nodeStyle)[0] !== _getFonts(parentStyle)[0]) {
    return true;
  }

  let hasStyle = [
    'text-decoration-line',
    'text-decoration-style',
    'font-weight',
    'font-style',
    'font-size'
  ].reduce((result, cssProp) => {
    return (
      result ||
      nodeStyle.getPropertyValue(cssProp) !==
        parentStyle.getPropertyValue(cssProp)
    );
  }, false);

  const tDec = nodeStyle.getPropertyValue('text-decoration');
  if (tDec.split(' ').length < 3) {
    // old style CSS text decoration
    hasStyle =
      hasStyle || tDec !== parentStyle.getPropertyValue('text-decoration');
  }

  return hasStyle;
}

export default elementIsDistinct;
