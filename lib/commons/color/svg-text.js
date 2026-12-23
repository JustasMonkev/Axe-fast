import Color from './color';
import { hasForcedColors } from './get-own-text-color';
import { getRectCenter } from '../math/get-rect-center';
import { isPointInRect } from '../math/is-point-in-rect';
import rectsOverlap from '../math/rects-overlap';
import { memoizeDuringRun } from '../../core/utils/memoize';
import { getRelative } from '../../core/utils/native-props';

const textNodeNames = ['text', 'tspan', 'textpath'];
const replacedNodeNames = ['image', 'use', 'foreignobject'];
const paintedSelector =
  'circle, ellipse, foreignObject, image, line, path, polygon, polyline, rect, use';
const paintedTextSelector = 'text, text a, tspan, textPath';
const unpaintedSelector = 'clipPath, defs, marker, mask, pattern, symbol';
const GLYPH_INSET = 0.2;
const CELL_SIZE = 100;
const MAX_CELLS = 100;

const getPaintedCells = memoizeDuringRun(function getPaintedCellsMemoized(svg) {
  const paintedCells = new Map();
  for (const shape of svg.querySelectorAll(
    `${paintedSelector}, ${paintedTextSelector}`
  )) {
    if (
      !shape.ownerSVGElement ||
      shape.closest(unpaintedSelector) ||
      !isPainted(shape, svg)
    ) {
      continue;
    }

    const isText = shape.matches(paintedTextSelector);
    const isPlainText = isText && !hasPaintedStroke(shape);
    const isBounded = (isText || !hasMarker(shape)) && !hasFilter(shape, svg);
    const rects = isText
      ? getTextRects(shape)
      : [...shape.getClientRects()].slice(0, 1);
    for (const nodeRect of rects) {
      const rect = isBounded ? getPaintedRect(shape, nodeRect, svg) : null;
      for (const cell of getCells(rect) ?? [null]) {
        if (!paintedCells.has(cell)) {
          paintedCells.set(cell, []);
        }
        paintedCells.get(cell).push({ shape, isText, isPlainText, rect });
      }
    }
  }
  return paintedCells;
});

function getCells(rect) {
  if (!rect) {
    return null;
  }

  const [left, top, right, bottom] = [
    rect.left,
    rect.top,
    rect.right,
    rect.bottom
  ].map(position => Math.floor(position / CELL_SIZE));
  if ((right - left + 1) * (bottom - top + 1) > MAX_CELLS) {
    return null;
  }

  const cells = [];
  for (let x = left; x <= right; x++) {
    for (let y = top; y <= bottom; y++) {
      cells.push(`${x},${y}`);
    }
  }
  return cells;
}

export function isSvgText(vNode) {
  return (
    textNodeNames.includes(vNode.props.nodeName) &&
    !!vNode.actualNode?.ownerSVGElement
  );
}

export function getSvgTextColor(vNode) {
  if (!hasColorFill(vNode)) {
    return new Color(0, 0, 0, 0);
  }

  const color = new Color().parseString(
    vNode.getComputedStylePropertyValue('fill')
  );
  color.alpha *= parseFloat(
    vNode.getComputedStylePropertyValue('fill-opacity')
  );
  return color;
}

export function getSvgTextScale(vNode) {
  if (!isSvgText(vNode)) {
    return 1;
  }

  const text = vNode.actualNode;
  let outerNode = text;
  while (outerNode.ownerSVGElement.ownerSVGElement) {
    outerNode = outerNode.ownerSVGElement;
  }

  const scale = getMatrixScale(outerNode.getCTM());
  return outerNode === text
    ? scale
    : (scale * getMatrixScale(text.getScreenCTM())) /
        getMatrixScale(outerNode.getScreenCTM());
}

export function canReadSvgText(vNode) {
  const getStyle = property => vNode.getComputedStylePropertyValue(property);

  if (
    hasForcedColors(vNode) ||
    !hasColorFill(vNode) ||
    hasStroke(getStyle) ||
    getStyle('text-shadow') !== 'none' ||
    parseFloat(getStyle('-webkit-text-stroke-width')) > 0
  ) {
    return false;
  }

  return (
    !hasFilterOrMask(vNode, getOutermostSvg(vNode.actualNode)) &&
    !isOnPaintedNode(vNode)
  );
}

function isOnPaintedNode({ actualNode, boundingClientRect: textRect }) {
  const textRects = getTextRects(actualNode);
  const centers = textRects.map(getRectCenter);
  const glyphRects = textRects.map(getGlyphRect);

  function isOn({ shape, isText, isPlainText, rect }) {
    if (!isText) {
      return (
        (!rect || rectsOverlap(textRect, rect)) && !shape.contains(actualNode)
      );
    }
    if (shape === actualNode || !rect) {
      return shape !== actualNode;
    }
    return isPlainText
      ? centers.some(center => isPointInRect(center, rect))
      : glyphRects.some(glyphRect => rectsOverlap(glyphRect, rect));
  }

  const paintedCells = getPaintedCells(getOutermostSvg(actualNode));
  const cells = getCells(textRect) ?? [...paintedCells.keys()];
  return [null, ...cells].some(cell => paintedCells.get(cell)?.some(isOn));
}

const getTextRects = memoizeDuringRun(function getTextRectsMemoized(node) {
  const range = document.createRange();
  return [...node.childNodes]
    .filter(({ nodeType, nodeValue }) => nodeType === 3 && nodeValue.trim())
    .map(textNode => {
      range.selectNodeContents(textNode);
      return range.getBoundingClientRect();
    })
    .filter(({ width }) => width > 0);
});

function getGlyphRect({ left, top, right, bottom }) {
  const insetY = (bottom - top) * GLYPH_INSET;
  const insetX = Math.min(insetY, (right - left) / 4);
  return {
    left: left + insetX,
    top: top + insetY,
    right: right - insetX,
    bottom: bottom - insetY
  };
}

function getMatrixScale(matrix) {
  return matrix
    ? Math.sqrt(Math.abs(matrix.a * matrix.d - matrix.b * matrix.c))
    : 1;
}

function hasFilterOrMask(vNode, svg) {
  while (vNode && svg.contains(vNode.actualNode)) {
    const values = ['filter', 'mask-image', '-webkit-mask-image'].map(
      property => vNode.getComputedStylePropertyValue(property)
    );
    if (
      values.some(value => value && value !== 'none') ||
      /url\(/.test(vNode.getComputedStylePropertyValue('mask'))
    ) {
      return true;
    }
    vNode = vNode.parent;
  }
  return false;
}

function hasColorFill(vNode) {
  return !/^(none|url|context)/.test(
    vNode.getComputedStylePropertyValue('fill')
  );
}

function getOutermostSvg(node) {
  while (node.ownerSVGElement) {
    node = node.ownerSVGElement;
  }
  return node;
}

function isPainted(shape, svg) {
  const style = window.getComputedStyle(shape);
  const getStyle = property => style.getPropertyValue(property);
  if (getStyle('visibility') !== 'visible' || isTransparent(shape, svg)) {
    return false;
  }

  return (
    replacedNodeNames.includes(shape.nodeName.toLowerCase()) ||
    hasMarker(shape) ||
    (getStyle('fill') !== 'none' &&
      parseFloat(getStyle('fill-opacity')) !== 0) ||
    hasStroke(getStyle)
  );
}

const isTransparent = memoizeDuringRun(
  function isTransparentMemoized(node, svg) {
    return (
      !!node &&
      node !== svg &&
      (parseFloat(window.getComputedStyle(node).getPropertyValue('opacity')) ===
        0 ||
        isTransparent(getRelative(node, 'parentElement'), svg))
    );
  }
);

function hasMarker(shape) {
  const style = window.getComputedStyle(shape);
  return ['marker-start', 'marker-mid', 'marker-end'].some(
    property => style.getPropertyValue(property) !== 'none'
  );
}

function hasPaintedStroke(node) {
  const style = window.getComputedStyle(node);
  return hasStroke(property => style.getPropertyValue(property));
}

const hasFilter = memoizeDuringRun(function hasFilterMemoized(node, svg) {
  return (
    !!node &&
    node !== svg &&
    (window.getComputedStyle(node).getPropertyValue('filter') !== 'none' ||
      hasFilter(getRelative(node, 'parentElement'), svg))
  );
});

function hasStroke(getStyle) {
  return (
    getStyle('stroke') !== 'none' &&
    parseFloat(getStyle('stroke-width')) !== 0 &&
    parseFloat(getStyle('stroke-opacity')) !== 0
  );
}

function getPaintedRect(shape, { left, top, right, bottom }, svg) {
  const margin = 1 + getStrokeReach(shape, svg);
  if (!isFinite(margin)) {
    return null;
  }

  return {
    left: left - margin,
    top: top - margin,
    right: right + margin,
    bottom: bottom + margin
  };
}

function getStrokeReach(shape, svg) {
  const strokes = [getStroke(shape), ...getUsedStrokes(getUsedNode(shape))];
  if (!strokes.some(({ isVisible }) => isVisible)) {
    return 0;
  }

  const scale = getMaxScale(shape.getScreenCTM());
  return strokes.reduce(
    (reach, { width, isScaled }) =>
      Math.max(reach, width * (isScaled ? scale : getHostScale(svg))),
    0
  );
}

function getUsedNode(shape) {
  const url = shape.nodeName.toLowerCase() === 'use' && shape.href.baseVal;
  return url && url[0] === '#'
    ? shape.getRootNode().getElementById(url.slice(1))
    : null;
}

const getUsedStrokes = memoizeDuringRun(function getUsedStrokesMemoized(node) {
  return node ? [node, ...node.querySelectorAll('*')].map(getStroke) : [];
});

function getStroke(node) {
  const style = window.getComputedStyle(node);
  const getStyle = property => style.getPropertyValue(property);
  const width = getStyle('stroke-width');
  const hasCorners =
    /^(path|poly)/.test(node.nodeName) &&
    getStyle('stroke-linejoin') === 'miter';
  const miterLimit = hasCorners ? parseFloat(getStyle('stroke-miterlimit')) : 0;

  return {
    isVisible: hasStroke(getStyle),
    isScaled: getStyle('vector-effect') !== 'non-scaling-stroke',
    width: /^[\d.e+-]+(px)?$/.test(width)
      ? parseFloat(width) * Math.max(1, miterLimit / 2)
      : Infinity
  };
}

function getMaxScale(matrix) {
  if (!matrix) {
    return 1;
  }

  const { a, b, c, d } = matrix;
  return (Math.hypot(a + d, b - c) + Math.hypot(a - d, b + c)) / 2;
}

const getHostScale = memoizeDuringRun(function getHostScaleMemoized(svg) {
  const { width, height } = svg.getBoundingClientRect();
  return Math.max(width / svg.clientWidth, height / svg.clientHeight);
});
