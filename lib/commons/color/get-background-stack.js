import getTextElementStack from '../dom/get-text-element-stack';
import { getNodeFromTree } from '../../core/utils';
import elementHasImage from './element-has-image';
import getOwnBackgroundColor from './get-own-background-color';
import incompleteData from './incomplete-data';
import reduceToElementsBelowFloating from '../dom/reduce-to-elements-below-floating';

/**
 * Get all elements rendered underneath the current element,
 * In the order they are displayed (front to back)
 *
 * @method getBackgroundStack
 * @memberof axe.commons.color
 * @param {Element} node
 * @param {Element[]} [obscuringElms=[]] filled with the elements that prevent the stack from being determined
 * @return {Array}
 */
export default function getBackgroundStack(node, obscuringElms = []) {
  const stacks = getTextElementStack(node).map(stack => {
    stack = reduceToElementsBelowFloating(stack, node);
    fixRowSpanBackground(stack);
    stack = sortPageBackground(stack);
    return stack;
  });

  for (let index = 0; index < stacks.length; index++) {
    const stack = stacks[index];
    removeEmptyOverlays(stack, node);

    if (stack[getBoxedSlotCount(stack, node)] !== node) {
      incompleteData.set('bgColor', 'bgOverlap');
      obscuringElms.push(...stack.slice(0, Math.max(stack.indexOf(node), 0)));
      return null;
    }

    // verify stacks are the same. elements below an opaque element can't
    // contribute to the background color, so they are left out when the
    // stacks differ
    // @see https://github.com/dequelabs/axe-core/issues/5127
    if (index !== 0 && !shallowArraysEqual(stack, stacks[0])) {
      const visible = removeHiddenBackgrounds(stack);
      const firstVisible = removeHiddenBackgrounds(stacks[0]);
      if (!shallowArraysEqual(visible, firstVisible)) {
        incompleteData.set('bgColor', 'elmPartiallyObscuring');
        obscuringElms.push(
          ...firstVisible.filter(elm => !stack.includes(elm)),
          ...visible.filter(elm => !stacks[0].includes(elm))
        );
        return null;
      }
    }
  }

  return stacks[0] || null;
}

/**
 * Remove the elements above the node that paint nothing, such as a touch
 * target or an empty link that covers a card
 * @see https://github.com/dequelabs/axe-core/issues/3464
 * @private
 * @param {Element[]} stack
 * @param {Element} node
 */
function removeEmptyOverlays(stack, node) {
  for (let index = stack.indexOf(node) - 1; index >= 0; index--) {
    const vNode = getNodeFromTree(stack[index]);
    vNode._isEmptyOverlay ??= isEmptyOverlay(vNode);
    if (vNode._isEmptyOverlay) {
      stack.splice(index, 1);
    }
  }
}

function isEmptyOverlay(vNode) {
  const { actualNode } = vNode;
  if (
    !['div', 'span', 'a'].includes(vNode.props.nodeName) ||
    actualNode.shadowRoot ||
    Array.from(actualNode.childNodes).some(
      ({ nodeType, nodeValue }) => nodeType !== 8 && nodeValue?.trim() !== ''
    )
  ) {
    return false;
  }

  const getStyle = property => vNode.getComputedStylePropertyValue(property);
  const hasLine = side =>
    getStyle(`${side}-width`) !== '0px' &&
    !['none', 'hidden'].includes(getStyle(`${side}-style`));
  const hasPseudo = pseudo =>
    !['none', 'normal'].includes(
      window.getComputedStyle(actualNode, pseudo).getPropertyValue('content')
    );

  return (
    hasTransparentBackground(actualNode) &&
    ['box-shadow', 'filter', 'backdrop-filter'].every(property =>
      ['none', ''].includes(getStyle(property))
    ) &&
    getStyle('display') !== 'list-item' &&
    !/auto|scroll/.test(getStyle('overflow')) &&
    ![
      'border-top',
      'border-right',
      'border-bottom',
      'border-left',
      'outline'
    ].some(hasLine) &&
    !['::before', '::after'].some(hasPseudo)
  );
}

function hasTransparentBackground(elm) {
  const style = window.getComputedStyle(elm);
  try {
    return (
      style.getPropertyValue('background-image') === 'none' &&
      getOwnBackgroundColor(style).alpha === 0
    );
  } catch {
    return false;
  }
}

/**
 * A spanning cell paints over its originating row's background, even
 * where its rectangle intersects a later row from the same group.
 * @see https://www.w3.org/TR/CSS22/tables.html#table-layers
 * @param {Element[]} stack Elements at a sample point, front to back
 */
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
    // A positioned cell can overlap the spanning cell. Its own row
    // still contributes a background at this point.
    if (index === -1 || stack.some(elm => elm.parentElement === stack[index])) {
      continue;
    }
    stack.splice(index, 1);
    if (
      !stack.includes(row) &&
      window.getComputedStyle(row).visibility === 'visible'
    ) {
      stack.splice(stack.indexOf(cell) + 1, 0, row);
    }
  }
}

/**
 * Count the <slot> elements of the node at the top of the stack. A slot with a
 * box (display other than contents) is painted over the node, but it is not
 * part of the flat tree, so the slotted text belongs to the node. Slots that
 * give the text a different look than the node are not counted.
 * @see https://github.com/dequelabs/axe-core/issues/4468
 * @private
 * @param {Element[]} stack
 * @param {Element} node
 * @returns {Number}
 */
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
  let parent = slotVNode.parent;
  while (parent?.props.nodeName === 'slot') {
    parent = parent.parent;
  }

  return (
    parent === vNode &&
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
    bodyIndex > 1 &&
    htmlBgColor.alpha === 0 &&
    !elementHasImage(document.documentElement)
  ) {
    // Only remove document.body if it was originally contained within the element stack
    if (bodyIndex > 1) {
      bgNodes.splice(bodyIndex, 1);

      // Put the body background as the lowest element
      bgNodes.push(document.body);
    }

    const htmlIndex = bgNodes.indexOf(document.documentElement);
    if (htmlIndex > 0) {
      bgNodes.splice(htmlIndex, 1);

      // Put the html background as the lowest element
      bgNodes.push(document.documentElement);
    }
  }
  return bgNodes;
}

/**
 * Remove the elements that are painted below the first element that fully
 * hides what is behind it
 * @method removeHiddenBackgrounds
 * @private
 * @param {Element[]} elmStack
 * @returns {Element[]}
 */
function removeHiddenBackgrounds(elmStack) {
  const opaqueIndex = elmStack.findIndex(isOpaque);
  if (opaqueIndex === -1) {
    return elmStack;
  }

  return elmStack.slice(0, opaqueIndex + 1);
}

/**
 * Check if an element has an opaque background color that isn't made
 * see-through by its own or an ancestor stacking context's opacity, blend
 * mode, filter, clip or mask
 * @method isOpaque
 * @private
 * @param {Element} elm
 * @returns {Boolean}
 */
function isOpaque(elm) {
  let bgColor;
  try {
    bgColor = getOwnBackgroundColor(window.getComputedStyle(elm));
  } catch {
    return false;
  }

  return (
    bgColor.alpha === 1 &&
    getNodeFromTree(elm)._stackingOrder.every(
      ({ vNode }) => !vNode || isSolidContext(vNode)
    )
  );
}

/**
 * Check if a node is painted without transparency, blending or clipping
 * @method isSolidContext
 * @private
 * @param {VirtualNode} vNode
 * @returns {Boolean}
 */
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
