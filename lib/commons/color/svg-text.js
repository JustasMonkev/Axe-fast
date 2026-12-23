import Color from './color';
import { hasForcedColors } from './get-own-text-color';
import { getBoundingRect } from '../math/get-bounding-rect';
import getIntersectionRect from '../math/get-intersection-rect';
import { isPointInRect } from '../math/is-point-in-rect';
import rectsOverlap from '../math/rects-overlap';
import { memoizeDuringRun } from '../../core/utils/memoize';
import { getRelative } from '../../core/utils/native-props';
import nodeSorter from '../../core/utils/node-sorter';

const textNodeNames = ['text', 'tspan', 'textpath'];
const replacedNodeNames = ['image', 'use', 'foreignobject'];
const paintedSelector =
  'circle, ellipse, foreignObject, image, line, path, polygon, polyline, rect, use';
const paintedTextSelector = 'text, text a, tspan, textPath';
const unpaintedSelector = 'clipPath, defs, marker, mask, pattern, symbol';
const identity = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };
const GLYPH_INSET = 0.2;
const MAX_GLYPH_RECTS = 100;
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
    const isBounded = (isText || !hasMarker(shape)) && !hasFilter(shape, svg);
    const reach = isBounded ? getStrokeReach(shape, svg) : Infinity;
    const rects = isText
      ? getTextRects(shape)
      : [...shape.getClientRects()].slice(0, 1);
    for (const nodeRect of rects) {
      const rect = isFinite(reach) ? growRect(nodeRect, reach + 1) : null;
      for (const cell of getCells(rect) ?? [null]) {
        if (!paintedCells.has(cell)) {
          paintedCells.set(cell, []);
        }
        paintedCells.get(cell).push({ shape, isText, reach, rect });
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
  const paintedCells = getPaintedCells(getOutermostSvg(actualNode));
  const cells = getCells(textRect) ?? [...paintedCells.keys()];
  const paintedNodes = new Set(
    [null, ...cells].flatMap(cell => paintedCells.get(cell) ?? [])
  );

  return [...paintedNodes].some(({ shape, isText, reach, rect }) => {
    if (!isText) {
      return (
        (!rect || rectsOverlap(textRect, rect)) && !shape.contains(actualNode)
      );
    }
    return (
      (!rect || textRects.some(ownRect => rectsOverlap(ownRect, rect))) &&
      nodeSorter(shape, actualNode) < 0 &&
      (!rect || isOnGlyphs(actualNode, shape, reach))
    );
  });
}

function isOnGlyphs(node, otherNode, reach) {
  const { matrix, scale, ownRects } = getGlyphs(node);
  const {
    matrix: otherMatrix,
    scale: otherScale,
    rects
  } = getGlyphs(otherNode);
  if (!scale || !otherScale) {
    return false;
  }

  const toOwnSpace = matrix.inverse().multiply(otherMatrix);
  return rects.some(rect => {
    const paintedRect = growRect(
      transformRect(rect, toOwnSpace, scale),
      reach && reach + 1
    );
    return ownRects.some(ownRect => getIntersectionRect(ownRect, paintedRect));
  });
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

const getGlyphs = memoizeDuringRun(function getGlyphsMemoized(node) {
  const text = node.closest('text, tspan, textPath');
  const matrix = text.getScreenCTM();
  const scale = getMatrixScale(matrix);
  const hasOtherText = node !== text || node.children.length > 0;
  const textRects = getTextRects(node);
  const count = text.getNumberOfChars();
  const step = Math.ceil(count / MAX_GLYPH_RECTS);
  const rects = [];
  for (let index = 0; index < count; index += step) {
    const glyphRects = [index, Math.min(index + step, count) - 1]
      .map(glyphIndex => getGlyphRect(text, glyphIndex))
      .filter(isOwnGlyph);
    if (glyphRects.length) {
      rects.push(getBoundingRect(glyphRects[0], glyphRects.at(-1)));
    }
  }

  const ownRects = rects.map(rect => transformRect(rect, identity, scale));
  return { matrix, scale, rects, ownRects };

  function isOwnGlyph(glyphRect) {
    if (glyphRect.right <= glyphRect.left) {
      return false;
    }
    const { left, top, right, bottom } = transformRect(glyphRect, matrix);
    const center = { x: (left + right) / 2, y: (top + bottom) / 2 };
    return !hasOtherText || textRects.some(rect => isPointInRect(center, rect));
  }
});

function getGlyphRect(text, index) {
  const { x, y, width, height } = text.getExtentOfChar(index);
  return {
    left: x + width * GLYPH_INSET,
    top: y + height * GLYPH_INSET,
    right: x + width * (1 - GLYPH_INSET),
    bottom: y + height * (1 - GLYPH_INSET)
  };
}

function transformRect(rect, { a, b, c, d, e, f }, scale = 1) {
  const x = (rect.left + rect.right) / 2;
  const y = (rect.top + rect.bottom) / 2;
  const halfWidth = x - rect.left;
  const halfHeight = y - rect.top;
  const centerX = a * x + c * y + e;
  const centerY = b * x + d * y + f;
  const reachX = Math.abs(a) * halfWidth + Math.abs(c) * halfHeight;
  const reachY = Math.abs(b) * halfWidth + Math.abs(d) * halfHeight;
  return {
    left: (centerX - reachX) * scale,
    top: (centerY - reachY) * scale,
    right: (centerX + reachX) * scale,
    bottom: (centerY + reachY) * scale
  };
}

function growRect({ left, top, right, bottom }, margin) {
  return {
    left: left - margin,
    top: top - margin,
    right: right + margin,
    bottom: bottom + margin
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
