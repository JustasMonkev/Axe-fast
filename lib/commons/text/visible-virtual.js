import { getRootNode, getVirtualNode, matchesSelector } from '../../core/utils';
import getRole from '../aria/get-role';
import getRoleType from '../aria/get-role-type';
import Color, { getColorChannels } from '../color/color';
import getOwnTextColor from '../color/get-own-text-color';
import { hasVisibleSvgPaint, isSvgText } from '../color/svg-text';
import isVisibleOnScreen from '../dom/is-visible-on-screen';
import isVisibleToScreenReaders from '../dom/is-visible-to-screenreader';
import appendText from './append-text';
import isIconLigature from './is-icon-ligature';
import sanitize from './sanitize';

/**
 * Returns the visible text of the virtual node
 * NOTE: when calculating the text or accessible text of a node that includes shadow
 * roots attached to it or its children, the flattened tree must be considered
 * rather than the "light DOM"
 * @method visibleVirtual
 * @memberof axe.commons.text
 * @instance
 * @param  {VirtualNode} element
 * @param  {Boolean} screenReader When provided, will evaluate visibility from the perspective of a screen reader
 * @param  {Boolean} noRecursing When False, the result will contain text from the element and it's children.
 * When True, the result will only contain text from the element
 * @param  {Object} [options]
 * @param  {Boolean} [options.ignoreIconLigature] When true, icon ligature text nodes are excluded
 * @param  {number} [options.pixelThreshold] Pixel threshold for icon ligature detection
 * @param  {number} [options.occurrenceThreshold] Occurrence threshold for icon ligature detection
 * @param  {String[]} [options.excludedDescendantRoleTypesFromLabel] Role types (e.g. `widget`) of
 * descendant elements whose subtree is left out. Applies only when the element
 * itself has one of these role types; otherwise all descendant text is kept.
 * A displayed excluded descendant counts as a word break. The element itself is
 * never excluded
 * @return {String}
 */
function visibleVirtual(element, screenReader, noRecursing, options = {}) {
  const vNode = getVirtualNode(element);
  const { excludedDescendantRoleTypesFromLabel } = options;
  // Only an element that is itself of an excluded role type leaves out its
  // nested ones
  const excludeTypes = hasRoleType(vNode, excludedDescendantRoleTypesFromLabel)
    ? excludedDescendantRoleTypesFromLabel
    : undefined;
  if (noRecursing && !vNode.children.some(hasOwnText)) {
    return '';
  }
  // Sanitizing each level trims a whitespace-only child down to an empty
  // string, gluing together the words on either side of it. Collect the text
  // as-is and sanitize once, here.
  return sanitize(
    collectVisibleText(element, screenReader, noRecursing, {
      ...options,
      excludeTypes
    })
  );
}

function hasOwnText({ props }) {
  return props.nodeType === 3 && /\S/.test(props.nodeValue);
}

function collectVisibleText(element, screenReader, noRecursing, options) {
  const vNode = getVirtualNode(element);
  const visibleMethod = screenReader
    ? isVisibleToScreenReaders
    : isVisibleOnScreen;

  // if the element does not have an actual node treat it as if
  // it is visible
  let isVisible;
  let hasColor;
  const isDisplayed = () =>
    (isVisible ??= !element.actualNode || visibleMethod(element));

  const {
    ignoreIconLigature,
    pixelThreshold,
    occurrenceThreshold,
    excludeTypes
  } = options;

  return vNode.children.reduce((text, child) => {
    const { nodeType, nodeValue } = child.props;
    let textToAdd = '';

    if (nodeType === 3) {
      // filter on text nodes
      if (!nodeValue || !isDisplayed()) {
        return text;
      }
      hasColor ??=
        !!screenReader || !vNode.actualNode || hasVisibleTextColor(vNode);
      textToAdd = hasColor ? nodeValue : firstLineText(vNode, child);
      if (
        !textToAdd ||
        (ignoreIconLigature &&
          isIconLigature(child, pixelThreshold, occurrenceThreshold))
      ) {
        return text;
      }
    } else if (!noRecursing) {
      // An excluded child's content is skipped, but when displayed it still
      // keeps the words around it apart
      if (hasRoleType(child, excludeTypes)) {
        textToAdd = !child.actualNode || visibleMethod(child) ? ' ' : '';
      } else {
        textToAdd = collectVisibleText(child, screenReader, false, options);
      }
    }

    return appendText(text, textToAdd, child);
  }, '');
}

function hasVisibleFirstLine(vNode) {
  const { actualNode } = vNode;
  if (
    isSvgText(vNode) ||
    !window.CSS?.supports?.('selector(::first-line)') ||
    ![
      'block',
      'inline-block',
      'list-item',
      'flow-root',
      'table-cell',
      'table-caption'
    ].includes(vNode.getComputedStylePropertyValue('display'))
  ) {
    return false;
  }
  const style = window.getComputedStyle(actualNode, '::first-line');
  const before = window.getComputedStyle(actualNode, '::before');
  return (
    isVisibleColor(
      style.getPropertyValue('-webkit-text-fill-color') || style.color
    ) &&
    (before.display === 'none' || ['none', 'normal'].includes(before.content))
  );
}

function setsTextColor(style) {
  return ['color', '-webkit-text-fill-color'].some(
    property =>
      !['', 'inherit', 'unset', 'currentcolor'].includes(
        style.getPropertyValue(property)
      )
  );
}

function hasColorRule(node, sheet, parentSelector) {
  const media = sheet.media?.mediaText;
  if (
    (media && !window.matchMedia(media).matches) ||
    (sheet.type === window.CSSRule.SUPPORTS_RULE &&
      !window.CSS.supports(sheet.conditionText))
  ) {
    return false;
  }
  for (const rule of sheet.cssRules) {
    let selector = rule.selectorText;
    if (selector && parentSelector) {
      const parent = `:is(${parentSelector})`;
      selector = selector.includes('&')
        ? selector.replaceAll('&', () => parent)
        : `${parent} ${selector}`;
    }
    if (
      selector &&
      setsTextColor(rule.style) &&
      matchesSelector(node, selector)
    ) {
      return true;
    }
    const group = rule.styleSheet || rule;
    if (
      'cssRules' in group &&
      hasColorRule(node, group, selector || parentSelector)
    ) {
      return true;
    }
  }
  return false;
}

function inheritsTextColor(node) {
  const root = getRootNode(node);
  try {
    return (
      !setsTextColor(node.style) &&
      ![...root.styleSheets, ...(root.adoptedStyleSheets || [])].some(
        sheet => !sheet.disabled && hasColorRule(node, sheet)
      )
    );
  } catch (error) {
    if (error.name === 'SecurityError' || error.name === 'SyntaxError') {
      return false;
    }
    throw error;
  }
}

function firstLineBlock(vNode) {
  if (vNode.getComputedStylePropertyValue('display') !== 'inline') {
    return hasVisibleFirstLine(vNode) ? vNode : null;
  }
  if (!vNode.parent?.actualNode || hasVisibleTextColor(vNode.parent)) {
    return null;
  }
  const block = firstLineBlock(vNode.parent);
  return block && inheritsTextColor(vNode.actualNode) ? block : null;
}

function firstLineText(vNode, child) {
  const block = firstLineBlock(vNode);
  if (!child.actualNode || !block) {
    return '';
  }

  const range = document.createRange();
  range.selectNodeContents(block.actualNode);
  const first = range.getClientRects()[0];
  range.selectNodeContents(child.actualNode);
  const rects = range.getClientRects();
  const [axis, edge] =
    block.getComputedStylePropertyValue('writing-mode') === 'horizontal-tb'
      ? ['top', 'bottom']
      : ['left', 'right'];
  if (!first || !rects.length || !rects[0].width || !rects[0].height) {
    return '';
  }
  const middle = (rects[0][axis] + rects[0][edge]) / 2;
  if (middle < first[axis] || middle >= first[edge]) {
    return '';
  }
  const { nodeValue } = child.props;
  if (rects[rects.length - 1][axis] === rects[0][axis]) {
    return nodeValue;
  }
  let start = 0;
  let end = nodeValue.length;
  while (start + 1 < end) {
    const mid = Math.floor((start + end) / 2);
    range.setEnd(child.actualNode, mid);
    const lines = range.getClientRects();
    if (!lines.length || lines[lines.length - 1][axis] === rects[0][axis]) {
      start = mid;
    } else {
      end = mid;
    }
  }
  return nodeValue.slice(0, start);
}

function hasRoleType(vNode, roleTypes) {
  if (!roleTypes?.length) {
    return false;
  }
  const role = getRole(vNode, { fallback: true });
  return roleTypes.includes(getRoleType(role || vNode));
}

export function hasVisibleTextColor(vNode) {
  try {
    // A text-shadow still paints transparent text
    return (
      (isSvgText(vNode)
        ? hasVisibleSvgPaint(vNode)
        : isVisibleColor(getOwnTextColor(vNode)) ||
          hasVisibleStroke(vNode) ||
          hasClippedBackground(vNode)) ||
      vNode.getComputedStylePropertyValue('text-shadow') !== 'none'
    );
  } catch {
    return true;
  }
}

function hasVisibleStroke(vNode) {
  return (
    parseFloat(
      vNode.getComputedStylePropertyValue('-webkit-text-stroke-width')
    ) > 0 &&
    isVisibleColor(
      vNode.getComputedStylePropertyValue('-webkit-text-stroke-color')
    )
  );
}

function hasClippedBackground(vNode) {
  const getStyle = property => vNode.getComputedStylePropertyValue(property);
  if (
    getStyle('background-clip').includes('text') &&
    (getStyle('background-image') !== 'none' ||
      isVisibleColor(getStyle('background-color')))
  ) {
    return true;
  }
  return !!vNode.parent && hasClippedBackground(vNode.parent);
}

function isVisibleColor(color) {
  const channels = getColorChannels(color);
  return channels
    ? channels[3] !== 0
    : new Color().parseString(color).alpha !== 0;
}

export default visibleVirtual;
