import { getVirtualNode } from '../../core/utils';
import {
  getNativeProp,
  getNodeType,
  getRelative
} from '../../core/utils/native-props';
import getRole from '../aria/get-role';
import getRoleType from '../aria/get-role-type';
import Color, { getColorChannels } from '../color/color';
import getOwnTextColor from '../color/get-own-text-color';
import { hasVisibleSvgPaint, isSvgText } from '../color/svg-text';
import getComposedParent from '../dom/get-composed-parent';
import isVisibleOnScreen from '../dom/is-visible-on-screen';
import isVisibleToScreenReaders from '../dom/is-visible-to-screenreader';
import appendText from './append-text';
import hasOwnColorRule from './has-own-color-rule';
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

function inheritsTextColor(node) {
  return (
    !getNativeProp(node, 'getAnimations')
      ?.call(node)
      .some(({ effect }) =>
        effect
          ?.getKeyframes()
          .some(frame => 'color' in frame || 'webkitTextFillColor' in frame)
      ) && !hasOwnColorRule(node)
  );
}

function firstLineBlock(vNode) {
  if (
    !['inline', 'contents'].includes(
      vNode.getComputedStylePropertyValue('display')
    )
  ) {
    return hasVisibleFirstLine(vNode) ? vNode : null;
  }
  if (!vNode.parent?.actualNode || hasVisibleTextColor(vNode.parent)) {
    return null;
  }
  const block = firstLineBlock(vNode.parent);
  return block && inheritsTextColor(vNode.actualNode) ? block : null;
}

function renderedChildren(element) {
  if (element instanceof window.HTMLSlotElement) {
    const assigned = element.assignedNodes();
    if (assigned.length) {
      return assigned;
    }
  }
  const root = getRelative(element, 'shadowRoot') || element;
  return getRelative(root, 'childNodes');
}

function firstLineStart(block, range) {
  const stack = [renderedChildren(block)[Symbol.iterator]()];
  while (stack.length) {
    const { done, value: node } = stack[stack.length - 1].next();
    if (done) {
      stack.pop();
      continue;
    }
    const type = getNodeType(node);
    if (type === 3) {
      range.selectNodeContents(node);
    } else if (type === 1) {
      const style = window.getComputedStyle(node);
      if (
        style.display === 'none' ||
        (style.display !== 'contents' &&
          (['absolute', 'fixed'].includes(style.position) ||
            style.float !== 'none'))
      ) {
        continue;
      }
      if (!(node instanceof window.HTMLBRElement)) {
        stack.push(renderedChildren(node)[Symbol.iterator]());
        continue;
      }
      range.selectNode(node);
    } else {
      continue;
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

function lineOffset(block, horizontal) {
  let x = horizontal ? 1 : 0;
  let y = horizontal ? 0 : 1;
  for (let node = block; node; node = getComposedParent(node)) {
    const { transform, rotate } = window.getComputedStyle(node);
    if (transform !== 'none') {
      const { a, b, c, d } = new window.DOMMatrixReadOnly(transform);
      [x, y] = [a * x + c * y, b * x + d * y];
    }
    if (rotate && rotate !== 'none') {
      const angle = (parseFloat(rotate.split(' ').pop()) * Math.PI) / 180;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      [x, y] = [x * cos - y * sin, x * sin + y * cos];
    }
  }
  const length = Math.hypot(x, y);
  return rect =>
    ((rect.top + rect.height / 2) * x - (rect.left + rect.width / 2) * y) /
    length;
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
  const offset = lineOffset(block.actualNode, horizontal);
  const center = offset(first.rect);
  const tolerance =
    Math.min(
      first.rect.width,
      first.rect.height,
      parseFloat(block.getComputedStylePropertyValue('font-size'))
    ) / 2;
  const inColumn = firstColumn(block.actualNode, horizontal);
  const onLine = lines => {
    const last = lines[lines.length - 1];
    return Math.abs(offset(last) - center) <= tolerance && inColumn(last);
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
