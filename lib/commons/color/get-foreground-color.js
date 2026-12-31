import Color from './color';
import getBackgroundColor, {
  blendStackingContexts
} from './get-background-color';
import getBackgroundStack from './get-background-stack';
import incompleteData from './incomplete-data';
import flattenColors from './flatten-colors';
import { flattenOntoCanvas } from './get-canvas-color';
import getOwnTextColor, { hasForcedColors } from './get-own-text-color';
import { getNodeFromTree } from '../../core/utils';
import getTextShadowColors from './get-text-shadow-colors';
import {
  getFilterBrightness,
  getStackingContext,
  hasBlendMode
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
  const vNode = getNodeFromTree(node);

  const colorStack = [
    // Start with -webkit-text-stroke, it is rendered on top
    () => (hasForcedColors(vNode) ? null : getStrokeColor(vNode, options)),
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

  if (fgColor.alpha === 1 && vNode._hasPlainBackdrop) {
    return flattenOntoCanvas(fgColor);
  }

  const stackingContexts = getStackingContext(node);
  if (!hasBlending(stackingContexts)) {
    if (fgColor.alpha === 1) {
      return flattenOntoCanvas(fgColor);
    }
    return blendStackingContexts(
      node,
      getBackgroundStack(node) ?? [],
      stackingContexts,
      [{ color: fgColor }]
    );
  }

  const context = findNodeInContexts(stackingContexts, node);
  return blendTextInContext(node, fgColor, context, stackingContexts);
}

function hasBlending(contexts) {
  return contexts.some(
    context =>
      context.opacity !== 1 ||
      hasBlendMode(context) ||
      getFilterBrightness(context.vNode).length > 0 ||
      hasBlending(context.descendants)
  );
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

function getStrokeColor(vNode, { textStrokeEmMin = 0 }) {
  const strokeWidth = parseFloat(
    vNode.getComputedStylePropertyValue('-webkit-text-stroke-width')
  );
  if (strokeWidth === 0) {
    return null;
  }
  const fontSize = vNode.getComputedStylePropertyValue('font-size');
  const relativeStrokeWidth = strokeWidth / parseFloat(fontSize);
  if (isNaN(relativeStrokeWidth) || relativeStrokeWidth < textStrokeEmMin) {
    return null;
  }

  const strokeColor = vNode.getComputedStylePropertyValue(
    '-webkit-text-stroke-color'
  );
  return new Color().parseString(strokeColor);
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
