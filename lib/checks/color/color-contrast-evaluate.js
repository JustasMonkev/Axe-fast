import { isVisibleOnScreen } from '../../commons/dom';
import {
  getPositioningParent,
  hasStackingContextStyle,
  isFlexOrGridContainer
} from '../../commons/dom/create-grid';
import { getFixedPositioningContainingBox } from '../../commons/dom/is-fixed-position';
import { hasUnicode, sanitize, removeUnicode } from '../../commons/text';
import {
  Color,
  flattenColors,
  getBackgroundColor,
  getForegroundColor,
  incompleteData,
  getContrast,
  getOwnBackgroundColor,
  getTextShadowColors,
  flattenShadowColors
} from '../../commons/color';
import {
  hasSolidContexts,
  hasTransparentBackground,
  isOpaque
} from '../../commons/color/get-background-stack';
import getOwnTextColor from '../../commons/color/get-own-text-color';
import getOwnVisibleText from '../../commons/color/get-own-visible-text';
import getPlainContrast from '../../commons/color/get-plain-contrast';
import { getFilterOpacity } from '../../commons/color/stacking-context';
import { getSvgTextScale } from '../../commons/color/svg-text';
import { isNativeTextbox } from '../../commons/forms';
import { getIntersectionRect } from '../../commons/math';
import { getNodeFromTree, getScroll, memoize } from '../../core/utils';
import { getRelative } from '../../core/utils/native-props';

const BLOCK_LEVEL = -0.4;
const FLOAT_LEVEL = -0.3;
const INLINE_LEVEL = -0.2;

export default function colorContrastEvaluate(node, options, virtualNode) {
  const {
    ignoreUnicode,
    ignoreLength,
    ignorePseudo,
    boldValue,
    boldTextPt,
    largeTextPt,
    contrastRatio,
    shadowOutlineEmMax,
    pseudoSizeThreshold
  } = options;

  if (!isVisibleOnScreen(virtualNode)) {
    this.data({ messageKey: 'hidden' });
    return true;
  }

  const { visibleText, isEmojis, ptSize, sizeText } = getTextFacts(virtualNode);
  if (ignoreUnicode && isEmojis) {
    this.data({ messageKey: 'nonBmp' });
    return undefined;
  }

  const fontWeight = virtualNode.getComputedStylePropertyValue('font-weight');
  const bold = parseFloat(fontWeight) >= boldValue || fontWeight === 'bold';

  const isSmallFont =
    (bold && ptSize < boldTextPt) || (!bold && ptSize < largeTextPt);

  const { expected, minThreshold, maxThreshold } = isSmallFont
    ? contrastRatio.normal
    : contrastRatio.large;

  // if element or a parent has pseudo content then we need to mark
  // as needs review
  const pseudoElms = findPseudoElements(virtualNode, {
    ignorePseudo,
    pseudoSizeThreshold
  });
  const needsPseudoReview = ({ vNode }) => {
    this.data({
      fontSize: sizeText,
      fontWeight: bold ? 'bold' : 'normal',
      messageKey: 'pseudoContent',
      expectedContrastRatio: expected + ':1'
    });

    this.relatedNodes(vNode.actualNode);
    incompleteData.clear();
    return undefined;
  };
  if (pseudoElms.some(isAbsolutePseudo)) {
    return needsPseudoReview(pseudoElms[0]);
  }

  // Thin shadows only. Thicker shadows are included in the background instead
  const hasShadow =
    virtualNode.getComputedStylePropertyValue('text-shadow') !== 'none';
  const shadowColors = hasShadow
    ? getTextShadowColors(node, {
        minRatio: 0.001,
        maxRatio: shadowOutlineEmMax
      })
    : [];
  if (shadowColors === null) {
    this.data({ messageKey: 'complexTextShadows' });
    return undefined;
  }

  const bgNodes = [];
  const bgColor = getBackgroundColor(node, bgNodes, shadowOutlineEmMax);
  const plainContrast = getPlainContrast(virtualNode);
  const fgColor = plainContrast
    ? plainContrast.fgColor
    : getForegroundColor(node, false, bgColor, options);

  let contrast = null;
  let contrastContributor = null;
  let shadowColor = null;
  if (plainContrast) {
    contrast = plainContrast.contrast;
  } else if (shadowColors.length === 0) {
    contrast = getContrast(bgColor, fgColor);
  } else if (fgColor && bgColor) {
    shadowColor = [...shadowColors, bgColor].reduce(flattenShadowColors);
    // Compare shadow, bgColor, textColor. Check passes if any is sufficient
    const fgBgContrast = getContrast(bgColor, fgColor);
    const bgShContrast = getContrast(bgColor, shadowColor);
    const fgShContrast = getContrast(shadowColor, fgColor);
    contrast = Math.max(fgBgContrast, bgShContrast, fgShContrast);
    if (contrast !== fgBgContrast) {
      contrastContributor =
        bgShContrast > fgShContrast ? 'shadowOnBgColor' : 'fgOnShadowColor';
    }
  }

  const visiblePseudoElms = getVisiblePseudoElms(pseudoElms, bgColor, bgNodes);
  const canPseudoChangeResult = textColor =>
    canChangeResult(
      visiblePseudoElms,
      bgColor,
      fgColor,
      [expected, minThreshold, maxThreshold],
      textColor
    );
  if (
    visiblePseudoElms.length &&
    (shadowColors.length ||
      !bgColor ||
      !fgColor ||
      (canPseudoChangeResult() &&
        canPseudoChangeResult(
          getTextColorAbove(
            visiblePseudoElms,
            virtualNode,
            fgColor,
            bgColor,
            bgNodes
          )
        )))
  ) {
    return needsPseudoReview(visiblePseudoElms[0]);
  }

  const isValid = contrast > expected;

  // ratio is outside range
  if (
    (typeof minThreshold === 'number' &&
      (typeof contrast !== 'number' || contrast < minThreshold)) ||
    (typeof maxThreshold === 'number' &&
      (typeof contrast !== 'number' || contrast > maxThreshold))
  ) {
    this.data({ contrastRatio: contrast });
    return true;
  }

  // truncate ratio to three digits while rounding down
  // 4.499 = 4.49, 4.019 = 4.01
  const truncatedResult = Math.floor(contrast * 100) / 100;

  // if fgColor or bgColor are missing, get more information.
  let missing;
  let colorParse;

  if (bgColor === null) {
    if (incompleteData.get('colorParse')) {
      missing = 'colorParse';
      colorParse = incompleteData.get('colorParse');
    } else {
      missing = incompleteData.get('bgColor');
    }
  } else if (!isValid) {
    missing = contrastContributor;
  }

  if (fgColor === null && incompleteData.get('colorParse')) {
    missing = 'colorParse';
    colorParse = incompleteData.get('colorParse');
  }

  const hasColors = fgColor !== null && bgColor !== null;
  const equalRatio = truncatedResult === 1;
  const shortTextContent = visibleText.length === 1;
  const emptyValue = !isValid && isEmptyTextEntry(virtualNode);
  if (hasColors) {
    if (equalRatio) {
      missing = incompleteData.set('bgColor', 'equalRatio');
    } else if (!isValid && shortTextContent && !ignoreLength) {
      // Check that the text content is a single character long
      missing = 'shortTextContent';
    } else if (emptyValue) {
      missing = 'emptyValue';
    }
  }

  const isUnknown =
    !hasColors ||
    equalRatio ||
    (shortTextContent && !ignoreLength && !isValid) ||
    emptyValue;
  let opacitySource;
  if (!isUnknown && !isValid) {
    const opacityParent = findOpacityParent(virtualNode);
    if (opacityParent) {
      opacitySource = 'a parent element';
      if (!bgNodes.includes(opacityParent.actualNode)) {
        bgNodes.push(opacityParent.actualNode);
      }
    } else if (hasReducedOpacity(virtualNode)) {
      opacitySource = 'the element';
    }
  }
  if (opacitySource && !missing) {
    missing = 'opacity';
  }

  // need both independently in case both are missing
  this.data({
    fgColor: plainContrast?.fgHex ?? fgColor?.toHexString(),
    bgColor: plainContrast?.bgHex ?? bgColor?.toHexString(),
    contrastRatio: truncatedResult,
    fontSize: sizeText,
    fontWeight: bold ? 'bold' : 'normal',
    messageKey: missing,
    expectedContrastRatio: expected + ':1',
    shadowColor: shadowColor ? shadowColor.toHexString() : undefined,
    colorParse: colorParse,
    ...(opacitySource && { opacitySource })
  });

  // We don't know, so we'll put it into Can't Tell
  if (isUnknown) {
    missing = null;
    incompleteData.clear();
    this.relatedNodes(bgNodes);
    return undefined;
  }

  if (!isValid) {
    this.relatedNodes(bgNodes);
  }

  return isValid;
}

const getTextFacts = memoize(
  function getTextFactsMemoized(vNode) {
    const visibleText = getOwnVisibleText(vNode);
    let fontSize = parseFloat(vNode.getComputedStylePropertyValue('font-size'));
    const svgScale = getSvgTextScale(vNode);
    if (svgScale !== 1) {
      fontSize = Math.round(fontSize * svgScale * 100) / 100;
    }
    return {
      visibleText,
      isEmojis: textIsEmojis(visibleText),
      ...getFontSizes(fontSize)
    };
  },
  { primitive: true }
);

const getFontSizes = memoize(function getFontSizesMemoized(fontSize) {
  return {
    ptSize: Math.ceil(fontSize * 72) / 96,
    sizeText: `${((fontSize * 72) / 96).toFixed(1)}pt (${fontSize}px)`
  };
});

function findOpacityParent({ parent }) {
  while (parent && !hasReducedOpacity(parent)) {
    parent = parent.parent;
  }
  return parent;
}

function hasReducedOpacity(vNode) {
  const opacity = parseFloat(vNode.getComputedStylePropertyValue('opacity'));
  return opacity * getFilterOpacity(vNode) < 1;
}

function findPseudoElements(
  vNode,
  { pseudoSizeThreshold = 0.25, ignorePseudo = false }
) {
  const pseudoElms = [];
  const text = vNode;
  vNode = ignorePseudo ? null : getPseudoHost(vNode);
  if (!vNode) {
    return pseudoElms;
  }
  const rect = text.boundingClientRect;
  const minimumSize = rect.width * rect.height * pseudoSizeThreshold;
  do {
    const gridItem = getGridItem(vNode, text);
    const beforeSize = getPseudoElementSize(vNode, ':before', gridItem, text);
    const afterSize = getPseudoElementSize(vNode, ':after', gridItem, text);
    if (beforeSize + afterSize > minimumSize) {
      const found = [
        { vNode, pseudo: ':before', size: beforeSize },
        { vNode, pseudo: ':after', size: afterSize }
      ]
        .filter(({ size }) => size > 0)
        .map(({ size, ...rest }) => ({ ...rest, part: size / minimumSize }));
      const absolute = found.filter(isAbsolutePseudo);
      if (getCoveredPart(absolute) > 1) {
        return absolute; // Combined area of before and after exceeds the minimum size
      }
      pseudoElms.push(...found.filter(elm => !absolute.includes(elm)));
    }
  } while ((vNode = vNode.parent && getPseudoHost(vNode.parent)));
  return pseudoElms;
}

/**
 * Find the nearest node, starting at the node itself, with a pseudo element
 * that can cover a text inside it.
 */
function getPseudoHost(vNode) {
  if (vNode._pseudoHost === undefined) {
    vNode._pseudoHost = [':before', ':after'].some(pseudo =>
      canPseudoCoverText(vNode, pseudo)
    )
      ? vNode
      : vNode.parent
        ? getPseudoHost(vNode.parent)
        : null;
  }
  return vNode._pseudoHost;
}

function canPseudoCoverText(vNode, pseudo) {
  const style = window.getComputedStyle(vNode.actualNode, pseudo);
  return (
    style.getPropertyValue('content') !== 'none' &&
    (['absolute', 'fixed'].includes(style.getPropertyValue('position')) ||
      canHoldGridItem(vNode))
  );
}

function canHoldGridItem(vNode) {
  return ['grid', 'inline-grid', 'contents'].includes(
    vNode.getComputedStylePropertyValue('display')
  );
}

function getGridItem(pseudoHost, vNode) {
  let gridItem;
  if (!canHoldGridItem(pseudoHost)) {
    return gridItem;
  }
  for (; vNode !== pseudoHost; vNode = vNode.parent) {
    if (vNode.getComputedStylePropertyValue('display') !== 'contents') {
      gridItem = vNode;
    }
  }
  return gridItem && isPlacedInGrid(gridItem) ? gridItem : undefined;
}

function getVisiblePseudoElms(pseudoElms, bgColor, bgNodes) {
  if (!pseudoElms.length) {
    return pseudoElms;
  }
  return pseudoElms
    .filter(pseudoElm => !bgColor || !isPaintedOver(pseudoElm, bgNodes))
    .filter(
      ({ vNode }, _, visible) =>
        getCoveredPart(visible.filter(other => other.vNode === vNode)) > 1
    );
}

function getCoveredPart(pseudoElms) {
  return pseudoElms.reduce((sum, { part }) => sum + part, 0);
}

function isAbsolutePseudo({ vNode, pseudo }) {
  const style = window.getComputedStyle(vNode.actualNode, pseudo);
  return style.getPropertyValue('position') === 'absolute';
}

function isPaintedOver(pseudoElm, bgNodes) {
  const cover = bgNodes.find(isOpaque);
  const { body, documentElement } = document;
  if (
    !cover ||
    cover === documentElement ||
    (cover === body && hasTransparentBackground(documentElement))
  ) {
    return false;
  }
  const coverVNode = getNodeFromTree(cover);
  const coverPath = getPaintPath(coverVNode);
  if (coverPath[coverPath.length - 1]?.vNode !== coverVNode) {
    const isInline =
      coverVNode.getComputedStylePropertyValue('display') === 'inline';
    coverPath.push({
      vNode: coverVNode,
      level: isInline ? INLINE_LEVEL : BLOCK_LEVEL
    });
  }
  return isPathAbove(coverPath, pseudoElm);
}

function getTextColorAbove(pseudoElms, vNode, fgColor, bgColor, bgNodes) {
  const textColor = new Color().parseString(getOwnTextColor(vNode));
  const textPath = [...getPaintPath(vNode), { vNode, level: INLINE_LEVEL }];
  return vNode.getComputedStylePropertyValue('text-shadow') === 'none' &&
    flattenColors(textColor, bgColor).toHexString() === fgColor.toHexString() &&
    (!bgNodes.length || isOpaque(bgNodes[0])) &&
    hasSolidContexts(vNode) &&
    pseudoElms.every(pseudoElm => isPathAbove(textPath, pseudoElm))
    ? textColor
    : null;
}

function isPathAbove(path, { vNode, pseudo }) {
  const pseudoPath = getPaintPath(getPseudoVNode(vNode, pseudo));
  const index = path.findIndex(
    (layer, i) => layer.vNode !== pseudoPath[i].vNode
  );
  if (index === -1) {
    return false;
  }
  const layer = path[index];
  const pseudoLayer = pseudoPath[index];
  return layer.level === pseudoLayer.level
    ? isAfterPseudo(layer.vNode, vNode, pseudo)
    : layer.level > pseudoLayer.level;
}

function getPaintPath(vNode) {
  const parent = getBoxParent(vNode);
  if (!parent) {
    return [];
  }

  const path = getPaintPath(parent);
  const getStyle = property => vNode.getComputedStylePropertyValue(property);
  const position = getStyle('position');
  const isPositioned = position !== 'static';
  const isItem = isFlexOrGridContainer(parent);
  const zIndex = isPositioned || isItem ? getStyle('z-index') : 'auto';
  const isContext =
    zIndex !== 'auto' ||
    ['fixed', 'sticky'].includes(position) ||
    hasStackingContextStyle(vNode);

  if (isContext || isPositioned) {
    return [
      ...path.filter(layer => layer.isContext),
      { vNode, level: parseInt(zIndex) || 0, isContext }
    ];
  }
  if (isItem || getStyle('display').startsWith('inline-')) {
    path.push({ vNode, level: INLINE_LEVEL });
  } else if (getStyle('float') !== 'none') {
    path.push({ vNode, level: FLOAT_LEVEL });
  }
  return path;
}

function isAfterPseudo(vNode, host, pseudo) {
  let parent = vNode._gridParent;
  while (parent && parent !== host) {
    if (parent.getComputedStylePropertyValue('display') !== 'contents') {
      vNode = parent;
    }
    parent = parent._gridParent;
  }
  if (!parent) {
    return false;
  }

  const pseudoVNode = getPseudoVNode(host, pseudo);
  const [order, pseudoOrder] = [vNode, pseudoVNode].map(
    item => parseInt(item.getComputedStylePropertyValue('order')) || 0
  );
  return isFlexOrGridContainer(getBoxParent(pseudoVNode)) &&
    order !== pseudoOrder
    ? order > pseudoOrder
    : pseudo === ':before';
}

function getBoxParent(vNode) {
  do {
    vNode = vNode._gridParent;
  } while (vNode?.getComputedStylePropertyValue('display') === 'contents');
  return vNode;
}

const getPseudoVNode = memoize(
  function getPseudoVNodeMemoized(vNode, pseudo) {
    const style = window.getComputedStyle(vNode.actualNode, pseudo);
    return {
      actualNode: vNode.actualNode,
      pseudoElement: `:${pseudo}`,
      _gridParent: vNode,
      _gridRoot: vNode._gridRoot,
      getComputedStylePropertyValue: property =>
        style.getPropertyValue(property)
    };
  },
  { primitive: true }
);

function canChangeResult(pseudoElms, bgColor, fgColor, limits, textColor) {
  const pseudoColors = pseudoElms.map(({ vNode, pseudo }) =>
    getPseudoColors(vNode, pseudo)
  );
  const alpha =
    1 - pseudoColors.reduce((rest, [color]) => rest * (1 - color.alpha), 1);
  const colors = textColor ? pseudoColors.flat() : getGrayRange(alpha);
  const layers = [Math.min, Math.max].map(getEdge => {
    const channels = ['red', 'green', 'blue'].map(channel =>
      getEdge(...colors.map(color => color[channel]))
    );
    return new Color(...channels, alpha);
  });
  const addLayers = color => [
    color,
    ...layers.map(layer => flattenColors(layer, color))
  ];
  const bgColors = addLayers(bgColor);
  const fgColors = textColor
    ? bgColors.map(color => flattenColors(textColor, color))
    : addLayers(fgColor);
  const [bgLow, bgHigh, fgLow, fgHigh] = [bgColors, fgColors].flatMap(range => {
    const luminances = range.map(color => color.getRelativeLuminance() + 0.05);
    return [Math.min(...luminances), Math.max(...luminances)];
  });
  const lowest = Math.max(bgLow / fgHigh, fgLow / bgHigh);
  const highest = Math.max(bgHigh / fgLow, fgHigh / bgLow);
  return (
    (textColor && lowest <= 1) ||
    limits.some(limit => lowest <= limit && highest > limit)
  );
}

const getPseudoColors = memoize(
  function getPseudoColorsMemoized(vNode, pseudo) {
    const style = window.getComputedStyle(vNode.actualNode, pseudo);
    const isPlainColor =
      style.getPropertyValue('content').startsWith('""') &&
      style.getPropertyValue('border-width') === '0px' &&
      ['background-image', 'backdrop-filter', 'box-shadow', 'filter'].every(
        property => ['', 'none'].includes(style.getPropertyValue(property))
      );
    if (!isPlainColor) {
      return getGrayRange(parseFloat(style.getPropertyValue('opacity')));
    }

    const color = getOwnBackgroundColor(style);
    return style.getPropertyValue('mix-blend-mode') === 'normal'
      ? [color]
      : getGrayRange(color.alpha);
  },
  { primitive: true }
);

function getGrayRange(alpha) {
  return [0, 255].map(channel => new Color(channel, channel, channel, alpha));
}

function getPseudoElementSize(vNode, pseudo, gridItem, textVNode) {
  const area = getPseudoElementArea(vNode, pseudo, gridItem);
  const fixedRect = area && getFixedPseudoElementRect(vNode, pseudo);
  if (!fixedRect) {
    return area;
  }

  const textRect = textVNode.boundingClientRect;
  const container = getFixedPositioningContainingBox(vNode);
  if (container) {
    return getIntersectionRect(textRect, container.boundingClientRect) ||
      !isScrolledInside(container, textVNode)
      ? getOverlapSize(fixedRect, textRect)
      : area;
  }

  const { left, top, bottom, width, height } = textRect;
  const isInView = top >= 0 && bottom <= window.innerHeight;
  const viewHeight = Math.min(height, window.innerHeight);
  const viewTop = isInView ? top : (window.innerHeight - viewHeight) / 2;
  const viewRect = new window.DOMRect(left, viewTop, width, viewHeight);
  return (getOverlapSize(fixedRect, viewRect) * height) / viewHeight;
}

function isScrolledInside(container, vNode) {
  while ((vNode = getPositioningParent(vNode)) && vNode !== container) {
    if (getScroll(vNode.actualNode)) {
      return true;
    }
  }
  return false;
}

function getOverlapSize(rect1, rect2) {
  const overlap = getIntersectionRect(rect1, rect2);
  return overlap ? overlap.width * overlap.height : 0;
}

const getFixedPseudoElementRect = memoize(
  function getFixedPseudoElementRectMemoized(vNode, pseudo) {
    const style = window.getComputedStyle(vNode.actualNode, pseudo);
    if (style.getPropertyValue('position') !== 'fixed') {
      return null;
    }

    const [left, marginLeft, top, marginTop, width, height] = [
      'left',
      'margin-left',
      'top',
      'margin-top',
      'width',
      'height'
    ].map(prop => parseFloat(style.getPropertyValue(prop)));
    const container = getFixedPositioningContainingBox(vNode);
    const containerMatrix = container
      ? getContainerMatrix(container)
      : new window.DOMMatrix();
    const transform = getTransform(style, width, height);
    if (!containerMatrix || !transform?.is2D) {
      return null;
    }

    const [originX, originY] = style
      .getPropertyValue('transform-origin')
      .split(' ')
      .map(parseFloat);
    const matrix = containerMatrix
      .scale(getZoom(vNode))
      .translate(left + marginLeft + originX, top + marginTop + originY)
      .multiply(transform)
      .translate(-originX, -originY);
    const corners = [
      [0, 0],
      [width, 0],
      [0, height],
      [width, height]
    ].map(([x, y]) => matrix.transformPoint({ x, y }));
    const [minX, minY, maxX, maxY] = [Math.min, Math.max].flatMap(getEdge =>
      ['x', 'y'].map(axis => getEdge(...corners.map(corner => corner[axis])))
    );
    return new window.DOMRect(minX, minY, maxX - minX, maxY - minY);
  },
  { primitive: true }
);

const getContainerMatrix = memoize(
  function getContainerMatrixMemoized(vNode) {
    const { actualNode, boundingClientRect } = vNode;
    const [width, height] = ['offsetWidth', 'offsetHeight'].map(name =>
      getRelative(actualNode, name)
    );
    if (width === undefined) {
      return null;
    }

    let matrix = new window.DOMMatrix();
    for (let ancestor = vNode; ancestor; ancestor = ancestor.parent) {
      const style = window.getComputedStyle(ancestor.actualNode);
      const { a, b, c, d, is2D } = getTransform(style) ?? {};
      if (!is2D) {
        return null;
      }
      matrix = new window.DOMMatrix([a, b, c, d, 0, 0]).multiply(matrix);
    }

    const isScrolled = actualNode !== document.scrollingElement;
    const [x, y] = ['Left', 'Top'].map(
      side =>
        getRelative(actualNode, `client${side}`) -
        (isScrolled ? getRelative(actualNode, `scroll${side}`) : 0)
    );
    const zoom = getZoom(vNode);
    return new window.DOMMatrix()
      .translate(
        boundingClientRect.left + boundingClientRect.width / 2,
        boundingClientRect.top + boundingClientRect.height / 2
      )
      .multiply(matrix)
      .translate((x - width / 2) * zoom, (y - height / 2) * zoom);
  },
  { primitive: true }
);

function getTransform(style, width = 0, height = 0) {
  const [offsetPath, translate, rotate, scale, transform] = [
    'offset-path',
    'translate',
    'rotate',
    'scale',
    'transform'
  ].map(prop => style.getPropertyValue(prop).replace(/^none$/, ''));
  const [x = 0, y = 0] = translate
    .split(' ')
    .filter(Boolean)
    .map((value, index) =>
      value.endsWith('%')
        ? (parseFloat(value) * [width, height][index]) / 100
        : parseFloat(value)
    );
  const [scaleX = 1, scaleY = scaleX] = scale
    .split(' ')
    .filter(Boolean)
    .map(Number);
  const angle = Number(rotate.replace('deg', ''));
  if (offsetPath || [x, y, angle, scaleX, scaleY].some(isNaN)) {
    return null;
  }

  return new window.DOMMatrix()
    .translate(x, y)
    .rotate(angle)
    .scale(scaleX, scaleY)
    .multiply(new window.DOMMatrix(transform));
}

function getZoom({ actualNode }) {
  return getRelative(actualNode, 'currentCSSZoom') ?? 1;
}

const getPseudoElementArea = memoize(
  function getPseudoElementAreaMemoized(vNode, pseudo, gridItem) {
    const style = window.getComputedStyle(vNode.actualNode, pseudo);
    const matchPseudoStyle = (prop, value) =>
      style.getPropertyValue(prop) === value;
    if (
      matchPseudoStyle('content', 'none') ||
      matchPseudoStyle('display', 'none') ||
      matchPseudoStyle('visibility', 'hidden') ||
      !(
        matchPseudoStyle('position', 'absolute') ||
        (matchPseudoStyle('position', 'fixed') &&
          !matchPseudoStyle('opacity', '0')) ||
        (gridItem && sharesGridCell(style, gridItem))
      )
    ) {
      return 0; // The pseudo element isn't visible
    }

    if (
      getOwnBackgroundColor(style).alpha === 0 &&
      matchPseudoStyle('background-image', 'none')
    ) {
      return 0; // There is no background
    }

    // Find the size of the pseudo element;
    const pseudoWidth = parseUnit(style.getPropertyValue('width'));
    const pseudoHeight = parseUnit(style.getPropertyValue('height'));
    if (pseudoWidth.unit !== 'px' || pseudoHeight.unit !== 'px') {
      // IE doesn't normalize to px. Infinity gets everything to undefined
      return pseudoWidth.value === 0 || pseudoHeight.value === 0 ? 0 : Infinity;
    }
    return pseudoWidth.value * pseudoHeight.value;
  },
  { primitive: true }
);

const isPlacedInGrid = memoize(
  function isPlacedInGridMemoized(vNode) {
    return (
      ['grid', 'inline-grid'].includes(
        getGridParent(vNode)?.getComputedStylePropertyValue('display')
      ) && hasGridPlacement(window.getComputedStyle(vNode.actualNode))
    );
  },
  { primitive: true }
);

function getGridParent({ parent }) {
  while (parent?.getComputedStylePropertyValue('display') === 'contents') {
    parent = parent.parent;
  }
  return parent;
}

function hasGridPlacement(style) {
  return ['row', 'column'].every(axis =>
    ['start', 'end'].some(
      edge =>
        !/^(auto$|span )/.test(style.getPropertyValue(`grid-${axis}-${edge}`))
    )
  );
}

function sharesGridCell(pseudoStyle, gridItem) {
  const gridVNode = getGridParent(gridItem);
  const itemStyle = window.getComputedStyle(gridItem.actualNode);
  return ['row', 'column'].every(axis => {
    const pseudoLines = getGridLines(pseudoStyle, axis);
    const itemLines = getGridLines(itemStyle, axis);
    if (pseudoLines.join() === itemLines.join()) {
      return true;
    }

    const template = getGridTemplate(gridVNode, axis);
    const [itemStart, itemEnd] = getGridRange(itemLines, template);
    const [pseudoStart, lastEnd] = getGridRange(pseudoLines, template);
    let pseudoEnd = lastEnd;
    if (pseudoLines.some(line => Number(line) < 0)) {
      const size = parseFloat(
        pseudoStyle.getPropertyValue(axis === 'row' ? 'height' : 'width')
      );
      let tracksSize = template.tracks
        .slice(pseudoStart - 1, pseudoEnd - 1)
        .reduce((sum, track) => sum + track, 0);
      while (size < tracksSize - 1 && pseudoEnd > pseudoStart + 1) {
        pseudoEnd--;
        tracksSize -= template.tracks[pseudoEnd - 1];
      }
    }
    return pseudoStart < itemEnd && itemStart < pseudoEnd;
  });
}

function getGridLines(style, axis) {
  return ['start', 'end'].map(edge =>
    style.getPropertyValue(`grid-${axis}-${edge}`)
  );
}

const getGridTemplate = memoize(
  function getGridTemplateMemoized({ actualNode }, axis) {
    const style = window.getComputedStyle(actualNode);
    const template = style.getPropertyValue(`grid-template-${axis}s`);
    const tracks = [];
    const names = new Map();
    if (template.startsWith('subgrid')) {
      return { tracks, names, trackCount: Infinity, lastLine: 0 };
    }

    const addName = (name, line) => {
      if (!names.has(name)) {
        names.set(name, []);
      }
      names.get(name).push(line);
    };
    for (const [token, lineNames] of template.matchAll(/\[([^\]]*)\]|\S+/g)) {
      if (lineNames === undefined) {
        tracks.push(parseFloat(token));
      } else {
        lineNames.split(' ').forEach(name => addName(name, tracks.length + 1));
      }
    }

    const areas = new Map();
    const rows = style
      .getPropertyValue('grid-template-areas')
      .match(/"[^"]+"/g);
    rows?.forEach((row, rowIndex) => {
      row
        .slice(1, -1)
        .split(' ')
        .forEach((name, columnIndex) => {
          const line = (axis === 'row' ? rowIndex : columnIndex) + 1;
          const [start = line] = areas.get(name) ?? [];
          areas.set(name, [start, line + 1]);
        });
    });
    areas.forEach(([start, end], name) => {
      addName(`${name}-start`, start);
      addName(`${name}-end`, end);
    });
    names.forEach(lines => lines.sort((a, b) => a - b));
    const lastLine = Math.max(1, ...[...names.values()].flat());
    return { tracks, names, trackCount: tracks.length, lastLine };
  },
  { primitive: true }
);

function getGridRange(lines, { names, trackCount, lastLine }) {
  const [start, end] = lines.map((line, index) => {
    if (/^(auto$|span )/.test(line)) {
      return NaN;
    }
    const [, number, name] = line.match(/^(-?\d+)? ?(.*)$/);
    if (!name) {
      return number < 0 ? trackCount + 2 + Number(number) : Number(number);
    }
    const edgeLines = names.get(`${name}-${index ? 'end' : 'start'}`);
    const namedLines = (!number && edgeLines) || names.get(name) || [];
    return number < 0
      ? (namedLines.at(number) ?? -Infinity)
      : (namedLines[(number ?? 1) - 1] ?? Infinity);
  });
  if (start === -Infinity || end === -Infinity) {
    return [-Infinity, Infinity];
  }
  const [, span = 1, spanName] =
    lines
      .find(line => line.startsWith('span '))
      ?.match(/^span (\d+)? ?(.*)$/) ?? [];
  const spanLines = spanName && (names.get(spanName) ?? []);
  const knownStart = start === Infinity ? lastLine + 1 : start;
  const knownEnd = end === Infinity ? lastLine + 1 : end;
  if (isNaN(start)) {
    const spanStart = spanLines
      ? (spanLines.filter(line => line < end).at(-span) ?? -Infinity)
      : knownEnd - span;
    return [spanStart, end];
  }
  if (isNaN(end) || start === end) {
    const spanEnd = spanLines
      ? (spanLines.filter(line => line > start)[span - 1] ?? Infinity)
      : start + Number(span);
    return [knownStart, spanEnd];
  }
  return [Math.min(knownStart, end), Math.max(start, end)];
}

function textIsEmojis(visibleText) {
  const options = { nonBmp: true };
  return (
    hasUnicode(visibleText, options) &&
    sanitize(removeUnicode(visibleText, options)) === ''
  );
}

function parseUnit(str) {
  const unitRegex = /^([0-9.]+)([a-z]+)$/i;
  const [, value = '', unit = ''] = str.match(unitRegex) || [];
  return {
    value: parseFloat(value),
    unit: unit.toLowerCase()
  };
}

/**
 * Whether a native text-entry control has no value to contrast-check.
 * Empty fields may use different colors once text is entered.
 * @param {VirtualNode} virtualNode
 * @return {Boolean}
 */
function isEmptyTextEntry(virtualNode) {
  const { type, value } = virtualNode.props;
  if (!isNativeTextbox(virtualNode) && type !== 'password') {
    return false;
  }

  return sanitize(value) === '';
}
