import createGrid from './create-grid';
import { callNative } from '../../core/utils/native-props';

/**
 * Visually sort nodes based on their stack order
 * References:
 * https://www.w3.org/Style/css2-updates/css2/zindex.html
 * https://www.w3.org/Style/css2-updates/css2/visuren.html#layers
 * @param {VirtualNode}
 * @param {VirtualNode}
 */
export default function visuallySort(a, b) {
  createGrid(); // Because we need ._stackingOrder
  return compareVisualOrder(a, b);
}

export function compareVisualOrder(a, b) {
  /*eslint no-bitwise: 0 */
  if (a._gridRoot === b._gridRoot) {
    if (isPaintedAbove(b, a)) {
      return 1;
    }
    if (isPaintedAbove(a, b)) {
      return -1;
    }
  }

  const aOrder = a._stackingOrder;
  const bOrder = b._stackingOrder;
  const length = Math.max(aOrder.length, bOrder.length);

  for (let i = 0; i < length; i++) {
    const aStack = aOrder[i];
    const bStack = bOrder[i];
    if (bStack === undefined) {
      return isBelowContents(aStack, b, bOrder) ? 1 : -1;
    } else if (aStack === undefined) {
      return isBelowContents(bStack, a, aOrder) ? -1 : 1;
    }

    // 7. the child stacking contexts with positive stack levels (least positive first).
    if (bStack.stackLevel > aStack.stackLevel) {
      return 1;
    }

    // 2. the child stacking contexts with negative stack levels (most negative first).
    if (bStack.stackLevel < aStack.stackLevel) {
      return -1;
    }

    // stacks share the same stack level so compare document order
    if (bStack.treeOrder !== aStack.treeOrder) {
      return bStack.treeOrder - aStack.treeOrder;
    }
  }

  // nodes are the same stacking order
  const aPosition = getPositionOrder(a);
  const bPosition = getPositionOrder(b);
  const hasSameRoot = a._gridRoot === b._gridRoot;

  if (hasSameRoot && aPosition === bPosition) {
    return b._gridIndex > a._gridIndex ? 1 : -1;
  }

  let aNode = a.actualNode;
  let bNode = b.actualNode;

  // elements don't correctly calculate document position when comparing
  // across shadow boundaries, so we need to compare the position of a
  // shared host instead

  // elements have different hosts
  if (!hasSameRoot) {
    // keep track of all parent hosts and find the one both nodes share
    const boundaries = [];
    while (aNode) {
      boundaries.push({
        root: callNative(aNode, 'getRootNode'),
        node: aNode
      });
      aNode = callNative(aNode, 'getRootNode').host;
    }

    while (
      bNode &&
      !boundaries.find(
        boundary => boundary.root === callNative(bNode, 'getRootNode')
      )
    ) {
      bNode = callNative(bNode, 'getRootNode').host;
    }

    // bNode is a node that shares a host with some part of the a parent
    // shadow tree, find the aNode that shares the same host as bNode
    aNode = boundaries.find(
      boundary => boundary.root === callNative(bNode, 'getRootNode')
    ).node;

    // sort child of shadow to it's host node by finding which element is
    // the child of the host and sorting it before the host
    if (aNode === bNode) {
      return callNative(a.actualNode, 'getRootNode') !==
        callNative(aNode, 'getRootNode')
        ? -1
        : 1;
    }
  }

  const {
    DOCUMENT_POSITION_FOLLOWING,
    DOCUMENT_POSITION_CONTAINS,
    DOCUMENT_POSITION_CONTAINED_BY
  } = window.Node;

  const docPosition = callNative(aNode, 'compareDocumentPosition', bNode);
  const DOMOrder = docPosition & DOCUMENT_POSITION_FOLLOWING ? 1 : -1;
  const isDescendant =
    docPosition & DOCUMENT_POSITION_CONTAINS ||
    docPosition & DOCUMENT_POSITION_CONTAINED_BY;

  // a child of a positioned element should also be on top of the parent
  if (aPosition === bPosition || isDescendant) {
    return DOMOrder;
  }
  return bPosition - aPosition;
}

/**
 * A node is painted above its ancestors, unless a negative z-index can pull it
 * behind them. This needs a lot less styles than a stacking order.
 */
function isPaintedAbove(vNode, ancestor) {
  let parent = vNode;
  while (parent?._gridIndex > ancestor._gridIndex) {
    parent = parent._gridParent;
  }
  return parent === ancestor && parent !== vNode && !canBePulledBack(vNode);
}

function canBePulledBack(vNode) {
  return (vNode._canBePulledBack ??=
    vNode.getComputedStylePropertyValue('z-index').startsWith('-') ||
    (!!vNode._gridParent && canBePulledBack(vNode._gridParent)));
}

function isBelowContents({ stackLevel }, vNode, stackingOrder) {
  return stackLevel < 0 && stackingOrder.at(-1).vNode !== vNode;
}

/**
 * Return the index order of how to position this element. return nodes in non-positioned, floating, positioned order
 * References:
 * https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_Positioning/Understanding_z_index/Stacking_without_z-index
 * https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_Positioning/Understanding_z_index/Stacking_and_float
 * https://www.w3.org/Style/css2-updates/css2/zindex.html
 * @param {VirtualNode} vNode
 * @return {Number}
 */
function getPositionOrder(vNode) {
  vNode._positionOrder ??= calculatePositionOrder(vNode);
  return vNode._positionOrder;
}

function calculatePositionOrder(vNode) {
  if (vNode.actualNode.ownerSVGElement instanceof window.SVGElement) {
    return getPositionOrder(vNode.parent);
  }
  // 5. the in-flow, inline-level, non-positioned descendants, including inline tables and inline blocks.
  if (vNode.getComputedStylePropertyValue('display').indexOf('inline') !== -1) {
    return 2;
  }
  // 4. the non-positioned floats.
  if (isFloated(vNode)) {
    return 1;
  }
  // 3. the in-flow, non-inline-level, non-positioned descendants.
  return 0;
}

/**
 * Check if a node or one of it's parents is floated.
 * Floating position should be inherited from the parent tree
 * @see https://github.com/dequelabs/axe-core/issues/2222
 */
function isFloated(vNode) {
  if (!vNode) {
    return false;
  }

  if (vNode._isFloated !== undefined) {
    return vNode._isFloated;
  }

  const floatStyle = vNode.getComputedStylePropertyValue('float');

  if (floatStyle !== 'none') {
    vNode._isFloated = true;
    return true;
  }

  const floated = isFloated(vNode.parent);
  vNode._isFloated = floated;
  return floated;
}
