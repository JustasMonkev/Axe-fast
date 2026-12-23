import incompleteData from './incomplete-data';
import getBackgroundStack, {
  hasUnrenderedPseudoElement
} from './get-background-stack';
import getOwnBackgroundColor from './get-own-background-color';
import getPaintedAncestor, { hasImage } from './get-painted-ancestor';
import elementHasImage from './element-has-image';
import Color from './color';
import flattenColors from './flatten-colors';
import getCanvasColor from './get-canvas-color';
import flattenShadowColors from './flatten-shadow-colors';
import getTextShadowColors from './get-text-shadow-colors';
import { addUnrenderedLayers } from '../dom/create-grid';
import { isViewportOverflow } from '../dom/get-overflow-hidden-ancestors';
import { getScrollRect, isScrolledBy } from '../dom/get-scroll-region';
import getVisibleChildTextRects from '../dom/get-visible-child-text-rects';
import { contains, getNodeFromTree } from '../../core/utils';
import {
  getFilterOpacity,
  getStackingContext,
  stackingContextToColor
} from './stacking-context';
import { canReadSvgText, isSvgText } from './svg-text';
import { callNative, getRelative } from '../../core/utils/native-props';

const ROUNDING_MARGIN = 0.05;

/**
 * Returns background color for element
 * Uses getBackgroundStack() to get all elements rendered underneath the current element,
 * to help determine the composite background color.
 *
 * @method getBackgroundColor
 * @memberof axe.commons.color
 * @param  {Element} elm Element to determine background color
 * @param  {Array}   [bgElms=[]] elements to inspect
 * @param  {Number}  shadowOutlineEmMax Thickness of `text-shadow` at which it becomes a background color
 * @returns {Color}
 */
export default function getBackgroundColor(
  elm,
  bgElms = [],
  shadowOutlineEmMax = 0.1
) {
  const vNode = getNodeFromTree(elm);
  const bgColorCache = vNode._cache.getBackgroundColor;

  if (bgColorCache) {
    bgElms.push(...bgColorCache.bgElms);
    incompleteData.set('bgColor', bgColorCache.incompleteData);
    return bgColorCache.bgColor;
  }

  const bgColor = _getBackgroundColor(elm, bgElms, shadowOutlineEmMax);

  vNode._cache.getBackgroundColor = {
    bgColor,
    bgElms,
    incompleteData: incompleteData.get('bgColor')
  };

  return bgColor;
}

function _getBackgroundColor(elm, bgElms, shadowOutlineEmMax) {
  const vNode = getNodeFromTree(elm);
  const isSvg = isSvgText(vNode);
  if (isSvg && !canReadSvgText(vNode)) {
    bgElms.push(elm.ownerSVGElement);
    incompleteData.set('bgColor', 'imgNode');

    return null;
  }

  const painted = getPlainlyPaintedAncestor(vNode);
  if (painted === null) {
    vNode._hasPlainBackground = true;
    return flattenColors(new Color(0, 0, 0, 0), getCanvasColor());
  }
  if (painted) {
    if (hasImage(painted)) {
      elementHasImage(painted.actualNode);
      bgElms.push(painted.actualNode);
      return null;
    }
    const solidColor = getSolidColor(painted);
    if (solidColor && isBehindText(painted, vNode)) {
      bgElms.push(painted.actualNode);
      vNode._hasPlainBackground = true;
      return new Color(solidColor);
    }
  }

  const elmStack = getBackgroundStack(elm, bgElms);
  if (!elmStack) {
    return null;
  }

  let textRects = getVisibleChildTextRects(elm);
  let scrollRect;
  let bgColors =
    getTextShadowColors(elm, {
      minRatio: shadowOutlineEmMax,
      ignoreEdgeCount: true
    }) ?? []; // Empty object shouldn't be necessary. Just being safe.
  if (bgColors.length) {
    bgColors = [{ color: bgColors.reduce(flattenShadowColors) }];
  }

  // Search the stack until we have an alpha === 1 background
  for (let i = 0; i < elmStack.length; i++) {
    const bgElm = elmStack[i];
    const bgVNode = getNodeFromTree(bgElm);
    const { _cache: bgCache } = bgVNode;

    if (
      bgVNode._subGrid &&
      isScrolledBy(vNode, bgVNode) &&
      !isViewportOverflow(bgElm)
    ) {
      scrollRect = getScrollRect(bgVNode);
      if (bgVNode._subGrid.skippedOverflow) {
        textRects = [scrollRect];
      }
    }

    const isSvgRoot = bgVNode.props.nodeName === 'svg';

    if (bgCache.backgroundAlpha === undefined || isSvgRoot) {
      const bgElmStyle = window.getComputedStyle(bgElm);
      const isOwnSvg = isSvg && isSvgRoot && contains(bgVNode, vNode);

      if (elementHasImage(bgElm, bgElmStyle, isOwnSvg)) {
        bgElms.push(bgElm);

        return null;
      }

      try {
        cacheBackground(bgVNode, bgElmStyle);
      } catch (error) {
        if (error && incompleteData.get('colorParse')) {
          return null;
        }
        throw error;
      }
    }

    const isUnrendered = !bgVNode._grid && contains(bgVNode, vNode);
    const hasUnrenderedPseudo =
      isUnrendered &&
      (bgCache.hasUnrenderedPseudo ??= hasUnrenderedPseudoElement(bgElm));

    if (bgCache.backgroundAlpha === 0 && !hasUnrenderedPseudo) {
      continue;
    }

    if (
      hasUnrenderedPseudo ||
      (isUnrendered && bgVNode._subGrid?.skippedOverflow)
    ) {
      bgElms.push(bgElm);
      incompleteData.set('bgColor', 'outsideViewport');

      return null;
    }

    if (isSvg && bgElm.ownerSVGElement) {
      bgElms.push(bgElm);
      incompleteData.set('bgColor', 'imgNode');

      return null;
    }

    if (isMaskedBehind(bgElm, elm)) {
      bgElms.push(bgElm);
      incompleteData.set('bgColor', 'bgMask');

      return null;
    }

    const isUnplacedLayer = !bgVNode._grid && !isUnrendered;
    const cell = elmStack[i - 1];
    let { backgroundRect } = bgCache;
    if (isSpanningCellOf(cell, bgElm)) {
      backgroundRect = getBackgroundRect(cell);
    } else if (contains(bgVNode, vNode)) {
      backgroundRect = bgCache.scrollableRect;
    }

    // abort if a node is partially obscured and obscuring element has a background
    if (
      backgroundRect &&
      (isUnplacedLayer ||
        (!fullyEncompasses(backgroundRect, textRects) &&
          !(scrollRect && fullyEncompasses(backgroundRect, [scrollRect])))) &&
      !fillsContainerOf(bgVNode, vNode)
    ) {
      bgElms.push(bgElm);
      incompleteData.set('bgColor', 'elmPartiallyObscured');

      return null;
    }

    // store elements contributing to the bg color.
    bgElms.push(bgElm);

    // Exit if the background is opaque
    if (bgCache.backgroundAlpha === 1) {
      break;
    }
  }

  const stackingContext = getStackingContext(elm, elmStack);
  return blendStackingContexts(elm, elmStack, stackingContext, bgColors);
}

function getPlainlyPaintedAncestor(vNode) {
  return vNode.getComputedStylePropertyValue('text-shadow') === 'none'
    ? getPaintedAncestor(vNode)
    : undefined;
}

function getSolidColor(vNode) {
  if (vNode._solidColor === undefined) {
    const { red, green, blue, alpha } = getOwnBackgroundColor(
      window.getComputedStyle(vNode.actualNode)
    );
    vNode._solidColor = alpha === 1 ? new Color(red, green, blue) : null;
  }
  return vNode._solidColor;
}

function isBehindText(bgVNode, vNode) {
  const { _cache: bgCache } = bgVNode;
  if (bgCache.backgroundAlpha === undefined) {
    cacheBackground(bgVNode, window.getComputedStyle(bgVNode.actualNode));
  }
  return (
    !bgCache.scrollableRect ||
    fullyEncompasses(
      bgCache.scrollableRect,
      getVisibleChildTextRects(vNode.actualNode)
    )
  );
}

function cacheBackground(bgVNode, style) {
  const { _cache: bgCache, actualNode } = bgVNode;
  bgCache.backgroundAlpha =
    getOwnBackgroundColor(style).alpha * getFilterOpacity(bgVNode);

  if (
    bgCache.backgroundAlpha !== 0 &&
    style.getPropertyValue('display') !== 'inline'
  ) {
    bgCache.backgroundRect = callNative(actualNode, 'getBoundingClientRect');
    bgCache.scrollableRect = getBackgroundRect(actualNode);
  }
}

export function blendStackingContexts(
  elm,
  elmStack,
  stackingContext,
  bgColors = []
) {
  bgColors = stackingContext.map(stackingContextToColor).concat(bgColors);

  const pageBgs = getPageBackgroundColors(
    elm,
    elmStack.includes(document.body)
  );
  bgColors.unshift(...pageBgs);

  // default to white if bgColors is empty
  if (bgColors.length === 0) {
    return getCanvasColor();
  }
  // Mix the colors together. Colors must be mixed in bottom up
  // order (background to foreground order) to produce the correct
  // result.
  // @see https://github.com/dequelabs/axe-core/issues/2924
  const blendedColor = bgColors.reduce((bgColor, fgColor) => {
    return flattenColors(
      fgColor.color,
      bgColor.color instanceof Color ? bgColor.color : bgColor,
      fgColor.blendMode
    );
  });

  // default page background is white which must be mixed last
  // @see https://www.w3.org/TR/compositing-1/#pagebackdrop
  return flattenColors(
    blendedColor.color instanceof Color ? blendedColor.color : blendedColor,
    getCanvasColor()
  );
}

function isSpanningCellOf(cell, row) {
  return (
    row.localName === 'tr' &&
    cell?.parentElement === row &&
    cell.rowSpan !== undefined &&
    cell.rowSpan !== 1 &&
    window.getComputedStyle(row).display === 'table-row' &&
    window.getComputedStyle(cell).display === 'table-cell'
  );
}

/**
 * Get the area covered by the background of a node, including scrollable overflow.
 * @private
 * @param {Element} node
 * @return {Object}
 */
function getBackgroundRect(node) {
  const nodeRect = callNative(node, 'getBoundingClientRect');
  if (node === document.body && isBodyPaintedAsBox()) {
    return nodeRect;
  }

  let { right, bottom } = nodeRect;
  const style = window.getComputedStyle(node);
  const isHtml = node instanceof window.HTMLHtmlElement;
  const paddingLeft = parseInt(style.getPropertyValue('padding-left'), 10);
  const paddingRight = parseInt(style.getPropertyValue('padding-right'), 10);
  const paddingTop = parseInt(style.getPropertyValue('padding-top'), 10);
  const paddingBottom = parseInt(style.getPropertyValue('padding-bottom'), 10);

  if (
    isHtml ||
    ['scroll', 'auto'].includes(style.getPropertyValue('overflow-x'))
  ) {
    right = Math.max(
      right,
      nodeRect.left +
        getRelative(node, 'scrollWidth') +
        paddingLeft +
        paddingRight
    );
  }
  if (
    isHtml ||
    ['scroll', 'auto'].includes(style.getPropertyValue('overflow-y'))
  ) {
    bottom = Math.max(
      bottom,
      nodeRect.top +
        getRelative(node, 'scrollHeight') +
        paddingTop +
        paddingBottom
    );
  }

  return { top: nodeRect.top, left: nodeRect.left, right, bottom };
}

function fillsContainerOf(bgVNode, vNode) {
  addUnrenderedLayers();
  const { _filledContainer } = bgVNode;
  return (
    !!_filledContainer &&
    (contains(_filledContainer, vNode) ||
      fillsContainerOf(_filledContainer, vNode))
  );
}

function isBodyPaintedAsBox() {
  const html = document.documentElement;
  const htmlStyle = window.getComputedStyle(html);
  return (
    htmlStyle.getPropertyValue('overflow') === 'visible' &&
    (getOwnBackgroundColor(htmlStyle).alpha !== 0 ||
      htmlStyle.getPropertyValue('background-image') !== 'none')
  );
}

function fullyEncompasses(bgRect, rects) {
  return rects.every(rect => {
    return (
      rect.top + ROUNDING_MARGIN >= bgRect.top &&
      rect.bottom - ROUNDING_MARGIN <= bgRect.bottom &&
      rect.left + ROUNDING_MARGIN >= bgRect.left &&
      rect.right - ROUNDING_MARGIN <= bgRect.right
    );
  });
}

function isMaskedBehind(bgElm, elm) {
  const vNode = getNodeFromTree(elm);
  let bgVNode = getNodeFromTree(bgElm);
  while (bgVNode && !contains(bgVNode, vNode)) {
    if (elementHasMask(bgVNode)) {
      return true;
    }
    bgVNode = bgVNode.parent;
  }
  return false;
}

function elementHasMask(vNode) {
  return ['mask-image', '-webkit-mask-image'].some(prop => {
    const value = vNode.getComputedStylePropertyValue(prop);
    return !!value && value !== 'none';
  });
}

function normalizeBlendMode(blendmode) {
  return !!blendmode ? blendmode : undefined;
}

/**
 * Get the page background color.
 * @private
 * @param {Element} elm
 * @param {Boolean} stackContainsBody
 * @return {Colors[]}
 */
function getPageBackgroundColors(elm, stackContainsBody) {
  const pageColors = [];

  // Body can sometimes appear out of order in the stack:
  //   1) Body is not the first element due to negative z-index elements
  //   2) Elements are positioned outside of body's rect coordinates
  //      (see https://github.com/dequelabs/axe-core/issues/1456)
  // In those instances we need to determine if we should use the
  // body background or the html background color
  if (!stackContainsBody) {
    // if the html element defines a bgColor and body defines a
    // bgColor but body's height is not the full viewport, then the
    // html bgColor fills the full viewport and body bgColor only
    // fills to its size. however, if the html element does not
    // define a bgColor, then the body bgColor fills the full
    // viewport. so if the body wasn't added to the elmStack, we
    // need to know which bgColor to get (html or body)
    const html = document.documentElement;
    const body = document.body;
    const htmlStyle = window.getComputedStyle(html);
    const bodyStyle = window.getComputedStyle(body);
    const htmlBgColor = getOwnBackgroundColor(htmlStyle);
    const bodyBgColor = getOwnBackgroundColor(bodyStyle);
    const bodyBgColorApplies =
      bodyBgColor.alpha !== 0 &&
      fullyEncompasses(getBackgroundRect(body), [
        callNative(elm, 'getBoundingClientRect')
      ]);
    if (
      (bodyBgColor.alpha !== 0 && htmlBgColor.alpha === 0) ||
      (bodyBgColorApplies && bodyBgColor.alpha !== 1)
    ) {
      pageColors.unshift({
        color: bodyBgColor,
        blendMode: normalizeBlendMode(
          bodyStyle.getPropertyValue('mix-blend-mode')
        )
      });
    }

    if (
      htmlBgColor.alpha !== 0 &&
      (!bodyBgColorApplies || (bodyBgColorApplies && bodyBgColor.alpha !== 1))
    ) {
      pageColors.unshift({
        color: htmlBgColor,
        blendMode: normalizeBlendMode(
          htmlStyle.getPropertyValue('mix-blend-mode')
        )
      });
    }
  }

  return pageColors;
}
