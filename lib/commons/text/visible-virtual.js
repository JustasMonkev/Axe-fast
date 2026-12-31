import { getRootNode, getVirtualNode, matchesSelector } from '../../core/utils';
import { getNativeProp } from '../../core/utils/native-props';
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
      if (hasColor) {
        textToAdd = nodeValue;
      } else if (!noRecursing) {
        textToAdd = firstLineText(vNode, child);
      }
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

function hasColorRule(node, sheet, parentSelector, firstLetter) {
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
      (firstLetter
        ? selector
            .split(',')
            .some(
              part =>
                /::?first-letter$/.test(part.trim()) &&
                matchesSelector(
                  node,
                  part.trim().replace(/::?first-letter$/, '') || '*'
                )
            )
        : matchesSelector(node, selector))
    ) {
      return true;
    }
    const group = rule.styleSheet || rule;
    if (
      'cssRules' in group &&
      hasColorRule(node, group, selector || parentSelector, firstLetter)
    ) {
      return true;
    }
  }
  return false;
}

function inheritsTextColor(node) {
  return (
    !setsTextColor(getNativeProp(node, 'style')) &&
    !getNativeProp(node, 'getAnimations')
      ?.call(node)
      .some(({ effect }) =>
        effect
          ?.getKeyframes()
          .some(frame => 'color' in frame || 'webkitTextFillColor' in frame)
      ) &&
    !hasOwnColorRule(node)
  );
}

function hasOwnColorRule(node, firstLetter = false) {
  const root = getRootNode(node);
  try {
    return [...root.styleSheets, ...(root.adoptedStyleSheets || [])].some(
      sheet =>
        !sheet.disabled && hasColorRule(node, sheet, undefined, firstLetter)
    );
  } catch (error) {
    if (error.name === 'SecurityError' || error.name === 'SyntaxError') {
      return !firstLetter;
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

function firstLineStart(block, range) {
  const { NodeFilter } = window;
  const walker = document.createTreeWalker(
    block,
    NodeFilter.SHOW_ELEMENT + NodeFilter.SHOW_TEXT,
    node => {
      if (node.nodeType === 3) {
        return NodeFilter.FILTER_ACCEPT;
      }
      const style = window.getComputedStyle(node);
      if (
        ['absolute', 'fixed'].includes(style.position) ||
        style.float !== 'none'
      ) {
        return NodeFilter.FILTER_REJECT;
      }
      return node.nodeName === 'BR'
        ? NodeFilter.FILTER_ACCEPT
        : NodeFilter.FILTER_SKIP;
    }
  );
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (node.nodeType === 3) {
      range.selectNodeContents(node);
    } else {
      range.selectNode(node);
    }
    const rect = range.getClientRects()[0];
    if (rect && (rect.width || rect.height)) {
      return { node, rect };
    }
  }
}

function firstColumn(block, horizontal) {
  const style = window.getComputedStyle(block);
  const count = parseInt(style.columnCount, 10);
  const width = parseFloat(style.columnWidth);
  if (!count && !width) {
    return () => true;
  }
  const bounds = block.getBoundingClientRect();
  const size = horizontal ? bounds.width : bounds.height;
  const gap = parseFloat(style.columnGap) || 0;
  const columns = Math.min(
    count || Infinity,
    width ? Math.max(1, Math.floor((size + gap) / (width + gap))) : Infinity
  );
  const advance = (size + gap) / columns;
  return rect => {
    const offset = horizontal
      ? rect.left + rect.width / 2 - bounds.left
      : rect.top + rect.height / 2 - bounds.top;
    return (style.direction === 'rtl' ? size - offset : offset) < advance;
  };
}

function prefixLength(range, node, accepts) {
  let start = 0;
  let end = node.length + 1;
  while (start + 1 < end) {
    const mid = Math.floor((start + end) / 2);
    range.setEnd(node, mid);
    const rects = range.getClientRects();
    if (!rects.length || accepts(rects)) {
      start = mid;
    } else {
      end = mid;
    }
  }
  return start;
}

function firstLineText(vNode, child) {
  const block = firstLineBlock(vNode);
  const node = child.actualNode;
  if (!node || !block) {
    return '';
  }
  const range = document.createRange();
  const first = firstLineStart(block.actualNode, range);
  range.selectNodeContents(node);
  const rects = range.getClientRects();
  if (!first || !rects.length || !rects[0].width || !rects[0].height) {
    return '';
  }
  const horizontal =
    block.getComputedStylePropertyValue('writing-mode') === 'horizontal-tb';
  const [axis, edge] = horizontal ? ['top', 'bottom'] : ['left', 'right'];
  const inColumn = firstColumn(block.actualNode, horizontal);
  const onLine = lines => {
    const last = lines[lines.length - 1];
    const middle = (last[axis] + last[edge]) / 2;
    return (
      middle >= first.rect[axis] && middle < first.rect[edge] && inColumn(last)
    );
  };
  if (!onLine([rects[0]])) {
    return '';
  }
  const end = onLine(rects) ? node.length : prefixLength(range, node, onLine);
  if (first.node === node && hasOwnColorRule(block.actualNode, true)) {
    const style = window.getComputedStyle(block.actualNode, '::first-letter');
    if (
      !isVisibleColor(
        style.getPropertyValue('-webkit-text-fill-color') || style.color
      )
    ) {
      const start = prefixLength(range, node, lines => lines.length === 1);
      return node.data.slice(start, end);
    }
  }
  return node.data.slice(0, end);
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
