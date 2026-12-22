import Color from './color';
import { hasForcedColors } from './get-own-text-color';
import rectsOverlap from '../math/rects-overlap';
import { memoizeDuringRun } from '../../core/utils/memoize';

const textNodeNames = ['text', 'tspan', 'textpath'];
const replacedNodeNames = ['image', 'use', 'foreignobject'];
const paintedSelector =
  'circle, ellipse, foreignObject, image, line, path, polygon, polyline, rect, use';
const unpaintedSelector = 'clipPath, defs, marker, mask, pattern, symbol';

const getPaintedShapes = memoizeDuringRun(
  function getPaintedShapesMemoized(svg) {
    const shapes = [];
    for (const shape of svg.querySelectorAll(paintedSelector)) {
      const rects = shape.getClientRects();
      if (
        rects.length &&
        !shape.closest(unpaintedSelector) &&
        isPainted(shape)
      ) {
        const isBounded = !hasMarker(shape) && !hasFilter(shape, svg);
        shapes.push({
          shape,
          rect: isBounded ? getPaintedRect(shape, rects[0]) : null
        });
      }
    }
    return shapes;
  }
);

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

  const svg = getOutermostSvg(vNode.actualNode);
  const textRect = vNode.boundingClientRect;
  return (
    !hasFilterOrMask(vNode, svg) &&
    !getPaintedShapes(svg).some(
      ({ shape, rect }) =>
        (!rect || rectsOverlap(textRect, rect)) &&
        !shape.contains(vNode.actualNode)
    )
  );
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

function isPainted(shape) {
  const style = window.getComputedStyle(shape);
  const getStyle = property => style.getPropertyValue(property);
  if (
    getStyle('visibility') !== 'visible' ||
    parseFloat(getStyle('opacity')) === 0
  ) {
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

function hasMarker(shape) {
  const style = window.getComputedStyle(shape);
  return ['marker-start', 'marker-mid', 'marker-end'].some(
    property => style.getPropertyValue(property) !== 'none'
  );
}

function hasFilter(node, svg) {
  while (node && node !== svg) {
    if (window.getComputedStyle(node).getPropertyValue('filter') !== 'none') {
      return true;
    }
    node = node.parentElement;
  }
  return false;
}

function hasStroke(getStyle) {
  return (
    getStyle('stroke') !== 'none' &&
    parseFloat(getStyle('stroke-width')) !== 0 &&
    parseFloat(getStyle('stroke-opacity')) !== 0
  );
}

function getPaintedRect(shape, { left, top, right, bottom }) {
  const style = window.getComputedStyle(shape);
  const matrix = shape.getScreenCTM();
  const scale = matrix ? Math.hypot(matrix.a, matrix.b, matrix.c, matrix.d) : 1;
  const strokeWidth = parseFloat(style.getPropertyValue('stroke-width')) || 0;
  const margin =
    style.getPropertyValue('stroke') === 'none' ? 1 : 1 + strokeWidth * scale;

  return {
    left: left - margin,
    top: top - margin,
    right: right + margin,
    bottom: bottom + margin
  };
}
