import getTextElementStack from '../dom/get-text-element-stack';
import { contains, getNodeFromTree } from '../../core/utils';
import elementHasImage from './element-has-image';
import getOwnBackgroundColor from './get-own-background-color';
import incompleteData from './incomplete-data';
import reduceToElementsBelowFloating from '../dom/reduce-to-elements-below-floating';
import { getRelative } from '../../core/utils/native-props';

const MAX_OBSCURING_ELMS = 5;

/**
 * Get all elements rendered underneath the current element,
 * In the order they are displayed (front to back)
 *
 * @method getBackgroundStack
 * @memberof axe.commons.color
 * @param {Element} node
 * @param {Element[]} [obscuringElms=[]] filled with up to five elements that prevent the stack from being determined
 * @return {Array}
 */
export default function getBackgroundStack(node, obscuringElms = []) {
  const stacks = getTextElementStack(node).map(stack => {
    stack = reduceToElementsBelowFloating(stack, node);
    fixRowSpanBackground(stack);
    return node === document.body ? stack : sortPageBackground(stack);
  });

  for (let index = 0; index < stacks.length; index++) {
    const stack = stacks[index];
    removeEmptyOverlays(stack, node);

    if (stack[getBoxedSlotCount(stack, node)] !== node) {
      incompleteData.set('bgColor', 'bgOverlap');
      obscuringElms.push(
        ...stack
          .slice(0, Math.max(stack.indexOf(node), 0))
          .slice(-MAX_OBSCURING_ELMS)
      );
      return null;
    }
    if (node === document.body) {
      sortPageBackground(stack);
    }

    // verify stacks are the same
    if (index !== 0 && !shallowArraysEqual(stack, stacks[0])) {
      const visible = removeHiddenBackgrounds(stack);
      const firstVisible = removeHiddenBackgrounds(stacks[0]);
      if (!shallowArraysEqual(visible, firstVisible)) {
        incompleteData.set('bgColor', 'elmPartiallyObscuring');
        obscuringElms.push(
          ...[
            ...firstVisible.filter(elm => !stack.includes(elm)),
            ...visible.filter(elm => !stacks[0].includes(elm))
          ].slice(0, MAX_OBSCURING_ELMS)
        );
        return null;
      }
    }
  }

  return stacks[0] || null;
}

function removeEmptyOverlays(stack, node) {
  for (let index = stack.indexOf(node) - 1; index >= 0; index--) {
    const vNode = getNodeFromTree(stack[index]);
    vNode._isEmptyOverlay ??= isEmptyOverlay(vNode);
    if (vNode._isEmptyOverlay) {
      stack.splice(index, 1);
    } else if (
      contains(vNode, getNodeFromTree(node)) &&
      hasTransparentBackground(vNode.actualNode)
    ) {
      stack.splice(index, 1);
      stack.splice(stack.indexOf(node) + 1, 0, vNode.actualNode);
    }
  }
}

function isEmptyOverlay(vNode) {
  const { actualNode } = vNode;
  if (
    !['div', 'span', 'a'].includes(vNode.props.nodeName) ||
    actualNode.shadowRoot ||
    Array.from(getRelative(actualNode, 'childNodes')).some(
      ({ nodeType, nodeValue }) => nodeType !== 8 && nodeValue?.trim() !== ''
    )
  ) {
    return false;
  }

  const getStyle = property => vNode.getComputedStylePropertyValue(property);
  const hasLine = side =>
    getStyle(`${side}-width`) !== '0px' &&
    !['none', 'hidden'].includes(getStyle(`${side}-style`));

  return (
    hasTransparentBackground(actualNode) &&
    ['box-shadow', 'filter', 'backdrop-filter', 'border-image-source'].every(
      property => ['none', ''].includes(getStyle(property))
    ) &&
    ['none', 'normal'].includes(getStyle('content')) &&
    getStyle('display') !== 'list-item' &&
    !/auto|scroll/.test(getStyle('overflow')) &&
    ![
      'border-top',
      'border-right',
      'border-bottom',
      'border-left',
      'outline'
    ].some(hasLine) &&
    !hasPseudoElement(actualNode)
  );
}

export function hasUnrenderedPseudoElement(elm) {
  return ['::before', '::after'].some(pseudo => {
    const style = window.getComputedStyle(elm, pseudo);
    const matches = (property, ...values) =>
      values.includes(style.getPropertyValue(property));
    return (
      !matches('content', 'none', 'normal') &&
      matches('position', 'absolute', 'fixed') &&
      matches('height', '0px') &&
      matches('visibility', 'visible') &&
      !matches('opacity', '0') &&
      !hasTransparentBackground(elm, style)
    );
  });
}

function hasPseudoElement(elm) {
  return ['::before', '::after'].some(
    pseudo =>
      !['none', 'normal'].includes(
        window.getComputedStyle(elm, pseudo).getPropertyValue('content')
      )
  );
}

export function hasTransparentBackground(
  elm,
  style = window.getComputedStyle(elm)
) {
  try {
    return (
      style.getPropertyValue('background-image') === 'none' &&
      getOwnBackgroundColor(style).alpha === 0
    );
  } catch {
    return false;
  }
}

function fixRowSpanBackground(stack) {
  const cells = stack.filter(
    elm =>
      (elm.localName === 'td' || elm.localName === 'th') && elm.rowSpan !== 1
  );
  for (const cell of cells) {
    const row = cell.parentElement;
    if (
      row?.localName !== 'tr' ||
      window.getComputedStyle(cell).display !== 'table-cell' ||
      window.getComputedStyle(cell).transform !== 'none' ||
      window.getComputedStyle(row).display !== 'table-row'
    ) {
      continue;
    }

    const index = stack.findIndex(
      elm =>
        elm.localName === 'tr' &&
        elm.parentElement === row.parentElement &&
        elm.sectionRowIndex > row.sectionRowIndex &&
        (!cell.rowSpan ||
          elm.sectionRowIndex < row.sectionRowIndex + cell.rowSpan) &&
        window.getComputedStyle(elm).display === 'table-row'
    );
    if (index !== -1) {
      if (stack.some(elm => elm.parentElement === stack[index])) {
        continue;
      }
      stack.splice(index, 1);
    }
    if (
      !stack.includes(row) &&
      window.getComputedStyle(row).visibility === 'visible'
    ) {
      stack.splice(stack.indexOf(cell) + 1, 0, row);
    }
  }
}

function getBoxedSlotCount(stack, node) {
  const index = stack.findIndex(elm => elm.nodeName !== 'SLOT');
  if (index < 1) {
    return 0;
  }

  const vNode = getNodeFromTree(node);
  const isPlainSlot = elm => isPlainSlotOf(getNodeFromTree(elm), vNode);
  return stack.slice(0, index).every(isPlainSlot) ? index : 0;
}

function isPlainSlotOf(slotVNode, vNode) {
  const assignedNodes = slotVNode.actualNode.assignedNodes({ flatten: true });
  const textVNodes = vNode.children.filter(
    ({ props }) => props.nodeType === 3 && props.nodeValue.trim()
  );

  return (
    textVNodes.length > 0 &&
    textVNodes.every(({ actualNode }) => assignedNodes.includes(actualNode)) &&
    !hasPseudoElement(slotVNode.actualNode) &&
    isSolidContext(slotVNode) &&
    ['color', 'font-size', 'font-weight', 'text-shadow'].every(
      property =>
        slotVNode.getComputedStylePropertyValue(property) ===
        vNode.getComputedStylePropertyValue(property)
    )
  );
}

/**
 * Look at document and body elements for relevant background information
 * @method sortPageBackground
 * @private
 * @param {Array} elmStack
 * @returns {Array}
 */
function sortPageBackground(elmStack) {
  const bodyIndex = elmStack.indexOf(document.body);
  const bgNodes = elmStack;

  // body can sometimes appear out of order in the stack when it
  // is not the first element due to negative z-index elements.
  // however, we only want to change order if the html element
  // does not define a background color (ya, it's a strange edge
  // case. it turns out that if html defines a background it treats
  // body as a normal element, but if it doesn't then body is treated
  // as the "html" element)
  const htmlBgColor = getOwnBackgroundColor(
    window.getComputedStyle(document.documentElement)
  );
  if (
    bodyIndex !== -1 &&
    htmlBgColor.alpha === 0 &&
    !elementHasImage(document.documentElement)
  ) {
    bgNodes.splice(bodyIndex, 1);

    // Put the body background as the lowest element
    bgNodes.push(document.body);

    const htmlIndex = bgNodes.indexOf(document.documentElement);
    if (htmlIndex > 0) {
      bgNodes.splice(htmlIndex, 1);

      // Put the html background as the lowest element
      bgNodes.push(document.documentElement);
    }
  }
  return bgNodes;
}

function removeHiddenBackgrounds(elmStack) {
  const opaqueIndex = elmStack.findIndex(isOpaque);
  if (opaqueIndex === -1) {
    return elmStack;
  }

  return elmStack.slice(0, opaqueIndex + 1);
}

export function isOpaque(elm) {
  let bgColor;
  try {
    bgColor = getOwnBackgroundColor(window.getComputedStyle(elm));
  } catch {
    return false;
  }

  return bgColor.alpha === 1 && hasSolidContexts(getNodeFromTree(elm));
}

export function hasSolidContexts({ _stackingOrder }) {
  return _stackingOrder.every(({ vNode }) => !vNode || isSolidContext(vNode));
}

function isSolidContext(vNode) {
  return (
    vNode.getComputedStylePropertyValue('opacity') === '1' &&
    vNode.getComputedStylePropertyValue('mix-blend-mode') === 'normal' &&
    ['filter', 'clip-path', '-webkit-mask-image'].every(
      property => vNode.getComputedStylePropertyValue(property) === 'none'
    )
  );
}

/**
 * Check to see if two arrays are equal
 * @see https://stackoverflow.com/a/16436975/2124254
 */
function shallowArraysEqual(a, b) {
  if (a === b) {
    return true;
  }
  if (a === null || b === null) {
    return false;
  }
  if (a.length !== b.length) {
    return false;
  }

  for (let i = 0; i < a.length; ++i) {
    if (a[i] !== b[i]) {
      return false;
    }
  }
  return true;
}
