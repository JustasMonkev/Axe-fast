import Color from './color';
import getBackgroundColor, {
  blendStackingContexts
} from './get-background-color';
import getBackgroundStack from './get-background-stack';
import incompleteData from './incomplete-data';
import flattenColors from './flatten-colors';
import getCanvasColor from './get-canvas-color';
import getOwnTextColor, { hasForcedColors } from './get-own-text-color';
import { getNodeFromTree } from '../../core/utils';
import getTextShadowColors from './get-text-shadow-colors';
import {
  getFilterBrightness,
  getStackingContext,
  stackingContextToColor
} from './stacking-context';
import { getSvgTextColor, isSvgText } from './svg-text';

/**
 * Returns the flattened foreground color of an element, or null if it can't be determined because
 * of transparency
 * @method getForegroundColor
 * @memberof axe.commons.color
 * @instance
 * @param {Element} node
 * @param {Boolean} noScroll (default false)
 * @param {Color} bgColor
 * @param {Object} Options
 * @return {Color|null}
 *
 * @deprecated noScroll parameter
 */
export default function getForegroundColor(node, _, bgColor, options = {}) {
  const nodeStyle = window.getComputedStyle(node);
  const vNode = getNodeFromTree(node);

  const colorStack = [
    // Start with -webkit-text-stroke, it is rendered on top
    () => (hasForcedColors(vNode) ? null : getStrokeColor(nodeStyle, options)),
    // Next color / -webkit-text-fill-color
    () => getTextColor(vNode),
    // If text is (semi-)transparent shadows are visible through it
    () => getTextShadowColors(node, { minRatio: 0 })
  ];
  let fgColors = [];

  try {
    for (const colorFn of colorStack) {
      const color = colorFn();
      if (!color) {
        continue;
      }

      fgColors = fgColors.concat(color);

      if (color.alpha === 1) {
        break;
      }
    }
  } catch (error) {
    if (error && incompleteData.get('colorParse')) {
      return null;
    }
    throw error;
  }

  const fgColor = fgColors.reduce((source, backdrop) => {
    return flattenColors(source, backdrop);
  });

  // Lastly blend the background
  bgColor ??= getBackgroundColor(node, []);
  if (bgColor === null) {
    const reason = incompleteData.get('bgColor');
    incompleteData.set('fgColor', reason);
    return null;
  }

  const stackingContexts = getStackingContext(node);
  const context = findNodeInContexts(stackingContexts, node);
  if (blendsAsGroup(context)) {
    return blendTextInContext(node, fgColor, context, stackingContexts);
  }

  return flattenColors(
    calculateBlendedForegroundColor(fgColor, context, stackingContexts),
    // default page background
    getCanvasColor()
  );
}

function blendsAsGroup(context) {
  while (context) {
    if (
      (context.blendMode && context.blendMode !== 'normal') ||
      getFilterBrightness(context.vNode).length
    ) {
      return true;
    }
    context = context.ancestor;
  }
  return false;
}

function blendTextInContext(node, fgColor, context, stackingContexts) {
  context.descendants.push({
    bgColor: fgColor,
    opacity: 1,
    blendMode: 'normal',
    descendants: []
  });
  const color = blendStackingContexts(
    node,
    getBackgroundStack(node) ?? [],
    stackingContexts
  );
  context.descendants.pop();
  return color;
}

function getTextColor(vNode) {
  if (isSvgText(vNode)) {
    return getSvgTextColor(vNode);
  }

  return new Color().parseString(getOwnTextColor(vNode));
}

function getStrokeColor(nodeStyle, { textStrokeEmMin = 0 }) {
  const strokeWidth = parseFloat(
    nodeStyle.getPropertyValue('-webkit-text-stroke-width')
  );
  if (strokeWidth === 0) {
    return null;
  }
  const fontSize = nodeStyle.getPropertyValue('font-size');
  const relativeStrokeWidth = strokeWidth / parseFloat(fontSize);
  if (isNaN(relativeStrokeWidth) || relativeStrokeWidth < textStrokeEmMin) {
    return null;
  }

  const strokeColor = nodeStyle.getPropertyValue('-webkit-text-stroke-color');
  return new Color().parseString(strokeColor);
}

/**
 * Blend a foreground color into the background stacking context, taking into account opacity at each step.
 * @param {Color} fgColor
 * @param {Object} context - The nodes stacking context
 * @param {Object[]} stackingContexts - Array of all stacking contexts
 * @return {Color}
 */
function calculateBlendedForegroundColor(fgColor, context, stackingContexts) {
  while (context) {
    // find the nearest ancestor that has opacity < 1
    if (context.opacity === 1 && context.ancestor) {
      context = context.ancestor;
      continue;
    }

    fgColor.alpha *= context.opacity;

    // when blending the foreground color to a background color with opacity,
    // we ignore the background color of the node itself and instead blend
    // with the stack behind it
    let stack = context.ancestor?.descendants || stackingContexts;
    if (context.opacity !== 1) {
      stack = stack.slice(0, stack.indexOf(context));
    }

    const bgColors = stack.map(stackingContextToColor);

    if (!bgColors.length) {
      context = context.ancestor;
      continue;
    }

    const bgColor = bgColors.reduce(
      (backdrop, source) => {
        return flattenColors(
          source.color,
          backdrop.color instanceof Color ? backdrop.color : backdrop
        );
      },
      {
        color: new Color(0, 0, 0, 0),
        blendMode: 'normal'
      }
    );

    fgColor = flattenColors(fgColor, bgColor);
    context = context.ancestor;
  }

  return fgColor;
}

/**
 * Find the stacking context that belongs to the passed in node
 * @param {Object} contexts - Array of stacking contexts
 * @param {Element} node
 * @returns {Object}
 */
function findNodeInContexts(contexts, node) {
  for (const context of contexts) {
    if (context.vNode?.actualNode === node) {
      return context;
    }

    const found = findNodeInContexts(context.descendants, node);
    if (found) {
      return found;
    }
  }
}
