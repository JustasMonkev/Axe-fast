import isVisibleOnScreen from './is-visible-on-screen';
import { getBoundingRect } from '../math/get-bounding-rect';
import getIntersectionRect from '../math/get-intersection-rect';
import { isPointInRect } from '../math/is-point-in-rect';
import VirtualNode from '../../core/base/virtual-node/virtual-node';
import memoize from '../../core/utils/memoize';
import { getNodeFromTree, getScroll, isShadowRoot } from '../../core/utils';
import constants from '../../core/constants';
import cache from '../../core/base/cache';
import assert from '../../core/utils/assert';
import getOverflowHiddenAncestors from './get-overflow-hidden-ancestors';

const ROOT_LEVEL = 0;
const FLOAT_LEVEL = 0.1;
const DEFAULT_LEVEL = 0.2;
let nodeIndex = 0;

/**
 * Setup the 2d grid and add every element to it, even elements not
 * included in the flat tree
 * @returns gridSize
 */
export default function createGrid(
  root = document.body,
  rootGrid,
  parentVNode = null
) {
  // Prevent multiple calls per run
  if (cache.get('gridCreated') && !parentVNode) {
    return constants.gridSize;
  }
  cache.set('gridCreated', true);

  // by not starting at the htmlElement we don't have to pass a custom
  // filter function into the treeWalker to filter out head elements,
  // which would be called for every node
  if (!parentVNode) {
    let vNode = getNodeFromTree(document.documentElement);
    if (!vNode) {
      vNode = new VirtualNode(document.documentElement);
    }

    nodeIndex = 0;
    vNode._gridRoot = document;
    vNode._gridIndex = nodeIndex++;
    vNode._stackingOrder = [
      createStackingContext(ROOT_LEVEL, true, vNode._gridIndex, null)
    ];
    rootGrid ??= new Grid();
    addNodeToGrid(rootGrid, vNode);

    if (getScroll(vNode.actualNode)) {
      const subGrid = new Grid(vNode);
      vNode._subGrid = subGrid;
    }
  }

  // IE11 requires the first 3 parameters
  // @see https://developer.mozilla.org/en-US/docs/Web/API/Document/createTreeWalker
  const treeWalker = document.createTreeWalker(
    root,
    window.NodeFilter.SHOW_ELEMENT,
    null,
    false
  );
  const gridRoot = root.getRootNode();
  let node = parentVNode ? treeWalker.nextNode() : treeWalker.currentNode;
  while (node) {
    let vNode = getNodeFromTree(node);

    if (vNode && vNode.parent) {
      parentVNode = vNode.parent;
    }
    // Elements with an assigned slot need to be a child of the slot element
    else if (node.assignedSlot) {
      parentVNode = getNodeFromTree(node.assignedSlot);
    }
    // An SVG in IE11 does not have a parentElement but instead has a
    // parentNode. but parentNode could be a shadow root so we need to
    // verify it's in the tree first
    else if (node.parentElement) {
      parentVNode = getNodeFromTree(node.parentElement);
    } else if (node.parentNode && getNodeFromTree(node.parentNode)) {
      parentVNode = getNodeFromTree(node.parentNode);
    }

    if (!vNode) {
      vNode = new axe.VirtualNode(node, parentVNode);
    }

    vNode._gridRoot = gridRoot;
    vNode._gridIndex = nodeIndex++;
    vNode._gridParent = parentVNode;
    vNode._stackingOrder = undefined;

    const scrollRegionParent = findScrollRegionParent(parentVNode);
    const grid = scrollRegionParent ? scrollRegionParent._subGrid : rootGrid;

    if (isScrollRegion(vNode)) {
      const subGrid = new Grid(vNode);
      vNode._subGrid = subGrid;
    }

    // filter out any elements with 0 width or height
    // (we don't do this before so we can calculate stacking context
    // of parents with 0 width/height)
    const rect = vNode.boundingClientRect;
    if (rect.width !== 0 && rect.height !== 0 && isVisibleOnScreen(vNode)) {
      getStackingOrder(vNode);
      addNodeToGrid(grid, vNode);
    }

    // add shadow root elements to the grid
    if (isShadowRoot(node)) {
      createGrid(node.shadowRoot, grid, vNode);
    }

    node = treeWalker.nextNode();
  }
  return constants.gridSize;
}

/**
 * Determine if node produces a stacking context.
 * References:
 * https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_Positioning/Understanding_z_index/The_stacking_context
 * https://github.com/gwwar/z-context/blob/master/devtools/index.js
 * @param {VirtualNode} vNode
 * @return {Boolean}
 */
function isStackingContext(vNode, parentVNode) {
  const position = vNode.getComputedStylePropertyValue('position');
  const zIndex = vNode.getComputedStylePropertyValue('z-index');

  // the root element (HTML) is skipped since we always start with a
  // stacking order of [0]

  // position: fixed or sticky
  if (position === 'fixed' || position === 'sticky') {
    return true;
  }

  // positioned (absolutely or relatively) with a z-index value other than "auto",
  if (zIndex !== 'auto' && position !== 'static') {
    return true;
  }

  // elements with an opacity value less than 1.
  if (vNode.getComputedStylePropertyValue('opacity') !== '1') {
    return true;
  }

  // elements with a transform value other than "none"
  const style = window.getComputedStyle(vNode.actualNode);
  const transform =
    style.getPropertyValue('-webkit-transform') ||
    style.getPropertyValue('-ms-transform') ||
    style.getPropertyValue('transform') ||
    'none';

  if (transform !== 'none') {
    return true;
  }

  // elements with a mix-blend-mode value other than "normal"
  const mixBlendMode = vNode.getComputedStylePropertyValue('mix-blend-mode');
  if (mixBlendMode && mixBlendMode !== 'normal') {
    return true;
  }

  // elements with a filter value other than "none"
  const filter = style.getPropertyValue('filter');
  if (filter && filter !== 'none') {
    return true;
  }

  // elements with a perspective value other than "none"
  const perspective = style.getPropertyValue('perspective');
  if (perspective && perspective !== 'none') {
    return true;
  }

  // element with a clip-path value other than "none"
  const clipPath = vNode.getComputedStylePropertyValue('clip-path');
  if (clipPath && clipPath !== 'none') {
    return true;
  }

  // element with a mask value other than "none"
  const mask =
    style.getPropertyValue('-webkit-mask') ||
    style.getPropertyValue('mask') ||
    'none';
  if (mask !== 'none') {
    return true;
  }

  // element with a mask-image value other than "none"
  const maskImage =
    style.getPropertyValue('-webkit-mask-image') ||
    style.getPropertyValue('mask-image') ||
    'none';
  if (maskImage !== 'none') {
    return true;
  }

  // element with a mask-border value other than "none"
  const maskBorder =
    style.getPropertyValue('-webkit-mask-border') ||
    style.getPropertyValue('mask-border') ||
    'none';
  if (maskBorder !== 'none') {
    return true;
  }

  // elements with isolation set to "isolate"
  if (style.getPropertyValue('isolation') === 'isolate') {
    return true;
  }

  // transform or opacity in will-change even if you don't specify values for these attributes directly
  const willChange = style.getPropertyValue('will-change');
  if (willChange === 'transform' || willChange === 'opacity') {
    return true;
  }

  // elements with -webkit-overflow-scrolling set to "touch"
  if (style.getPropertyValue('-webkit-overflow-scrolling') === 'touch') {
    return true;
  }

  // element with a contain value of "layout" or "paint" or a composite value
  // that includes either of them (i.e. contain: strict, contain: content).
  const contain = style.getPropertyValue('contain');
  if (['layout', 'paint', 'strict', 'content'].includes(contain)) {
    return true;
  }

  // a flex item or gird item with a z-index value other than "auto", that is the parent element display: flex|inline-flex|grid|inline-grid,
  if (zIndex !== 'auto' && isFlexOrGridContainer(parentVNode)) {
    return true;
  }

  return false;
}

/**
 * Determine if element is a flex or grid container.
 * @param {VirtualNode} vNode
 * @return {Boolean}
 */
function isFlexOrGridContainer(vNode) {
  if (!vNode) {
    return false;
  }

  const display = vNode.getComputedStylePropertyValue('display');
  return ['flex', 'inline-flex', 'grid', 'inline-grid'].includes(display);
}

/**
 * Get the stacking order of an element that was visited by the grid. Elements
 * outside of the grid only get one when a descendant or a caller needs it.
 * @param {VirtualNode} vNode
 * @return {Object[]}
 */
export function getStackingOrder(vNode) {
  vNode._stackingOrder ??= createStackingOrder(
    vNode,
    vNode._gridParent,
    vNode._gridIndex
  );
  return vNode._stackingOrder;
}

/**
 * Determine the stacking order of an element. The stacking order is an array of
 * stacking contexts in ancestor order.
 * @param {VirtualNode} vNode
 * @param {VirtualNode} parentVNode
 * @param {Number} treeOrder
 * @return {Number[]}
 */
function createStackingOrder(vNode, parentVNode, treeOrder) {
  let stackingOrder = getStackingOrder(parentVNode);

  // if an element is positioned or creates a stacking context, find the first
  // true stack (not a pseudo stack created from positioned or floated elements
  // without a z-index) and create a new stack at that point (step #5 and step #8)
  // @see https://www.w3.org/TR/CSS2/zindex.html
  const isRealStack = isStackingContext(vNode, parentVNode);
  const isPositioned =
    vNode.getComputedStylePropertyValue('position') !== 'static';

  if (isRealStack || isPositioned) {
    const firstPseudo = stackingOrder.findIndex(({ pseudo }) => !!pseudo);
    if (firstPseudo !== -1) {
      stackingOrder = stackingOrder.slice(0, firstPseudo);
    }
  }

  const stackLevel = getStackLevel(
    vNode,
    parentVNode,
    isRealStack || isPositioned
  );
  if (stackLevel !== null) {
    // pseudo only if this element does not create a real stacking context
    return stackingOrder.concat(
      createStackingContext(stackLevel, !isRealStack, treeOrder, vNode)
    );
  }
  return stackingOrder;
}

/**
 * Create a stacking context, keeping track of the stack level, tree order, and virtual
 * node container.
 * @see https://www.w3.org/TR/CSS2/zindex.html
 * @see https://www.w3.org/TR/CSS2/visuren.html#layers
 * @param {Number} stackLevel - The stack level of the stacking context
 * @param {Boolean} pseudo - If the stack is a pseudo stack or a true stack
 * @param {Number} treeOrder - The elements depth-first traversal order
 * @param {VirtualNode} vNode - The virtual node that is the container for the stacking context
 */
function createStackingContext(stackLevel, pseudo, treeOrder, vNode) {
  return {
    stackLevel,
    pseudo,
    treeOrder,
    vNode
  };
}

/**
 * Calculate the level of the stacking context.
 * @param {VirtualNode} vNode - The virtual node container of the stacking context
 * @param {VirtualNode} parentVNode - The parent virtual node of the vNode
 * @param {Boolean} isStack - If the vNode creates a real or pseudo stack
 * @return {Number|null}
 */
function getStackLevel(vNode, parentVNode, isStack) {
  const zIndex = getRealZIndex(vNode, parentVNode);
  if (!['auto', '0'].includes(zIndex)) {
    return parseInt(zIndex);
  }

  // step #5 floating elements are sorted below step #8, even if the floating
  // element is itself a stacking context (real or pseudo)
  if (vNode.getComputedStylePropertyValue('float') !== 'none') {
    return FLOAT_LEVEL;
  }

  // step #8 both real and pseudo stacks get sorted at the same layer
  return isStack ? DEFAULT_LEVEL : null;
}

/**
 * Calculate the z-index value of a node taking into account when doesn't apply.
 * @param {VirtualNode} vNode - The virtual node to get z-index of
 * @param {VirtualNode} parentVNode - The parent virtual node of the vNode
 * @return {Number|'auto'}
 */
function getRealZIndex(vNode, parentVNode) {
  const position = vNode.getComputedStylePropertyValue('position');
  if (position === 'static' && !isFlexOrGridContainer(parentVNode)) {
    // z-index is ignored on position:static, except if on a flex or grid
    // @see https://www.w3.org/TR/css-flexbox-1/#painting
    // @see https://www.w3.org/TR/css-grid-1/#z-order
    return 'auto';
  }
  return vNode.getComputedStylePropertyValue('z-index');
}

/**
 * Determine if an element is a scroll region. Only elements with a scrollable
 * overflow can be, so the scroll dimensions of other elements are not read.
 * @param {VirtualNode} vNode
 * @return {Boolean}
 */
function isScrollRegion(vNode) {
  return (
    /auto|scroll/.test(vNode.getComputedStylePropertyValue('overflow')) &&
    !!getScroll(vNode.actualNode)
  );
}

/**
 * Return the closest ancestor that is a scroll region.
 * @param {VirtualNode} parentVNode
 * @return {VirtualNode|null}
 */
const findScrollRegionParent = memoize(
  function findScrollRegionParentMemoized(parentVNode) {
    if (!parentVNode) {
      return null;
    }

    if (isScrollRegion(parentVNode)) {
      return parentVNode;
    }

    return findScrollRegionParent(
      getNodeFromTree(
        parentVNode.actualNode.parentElement ||
          parentVNode.actualNode.parentNode
      )
    );
  },
  { primitive: true }
);

/**
 * Add a node to every cell of the grid it intersects with.
 * @param {Grid}
 * @param {VirtualNode}
 */
function addNodeToGrid(grid, vNode) {
  const overflowHiddenNodes = getOverflowHiddenAncestors(vNode);

  vNode.clientRects.forEach(clientRect => {
    // ignore any rects that are outside the bounds of overflow hidden ancestors
    const visibleRect = overflowHiddenNodes.reduce((rect, overflowNode) => {
      return rect && getIntersectionRect(rect, overflowNode.boundingClientRect);
    }, clientRect);

    if (!visibleRect) {
      return;
    }

    // save a reference to where this element is in the grid so we
    // can find it even if it's in a subgrid
    vNode._grid ??= grid;
    const gridRect = grid.getGridPositionOfRect(visibleRect);
    grid.loopGridPosition(gridRect, gridCell => {
      // nodes are added one at a time, so a repeat is always the last entry
      if (gridCell[gridCell.length - 1] !== vNode) {
        gridCell.push(vNode);
      }
    });
  });
}

class Grid {
  constructor(container = null) {
    this.container = container;
    this.cells = [];
  }

  /**
   * Convert x or y coordinate from rect, to a position in the grid
   * @param {number}
   * @returns {number}
   */
  toGridIndex(num) {
    return Math.floor(num / constants.gridSize);
  }

  /**
   * Return an an array of nodes available at a particular grid coordinate
   * @param {DOMPoint} gridPosition
   * @returns {Array<AbstractVirtualNode>}
   */
  getCellFromPoint({ x, y }) {
    assert(this.boundaries, 'Grid does not have cells added');
    const rowIndex = this.toGridIndex(y);
    const colIndex = this.toGridIndex(x);
    assert(
      isPointInRect({ y: rowIndex, x: colIndex }, this.boundaries),
      'Element midpoint exceeds the grid bounds'
    );
    const row = this.cells[rowIndex - this.cells._negativeIndex] ?? [];
    return row[colIndex - row._negativeIndex] ?? [];
  }

  /**
   * Loop over all cells within the gridPosition rect
   * @param {DOMRect} gridPosition
   * @param {Function} callback
   */
  loopGridPosition(gridPosition, callback) {
    const { left, right, top, bottom } = gridPosition;
    if (this.boundaries) {
      gridPosition = getBoundingRect(this.boundaries, gridPosition);
    }
    this.boundaries = gridPosition;

    loopNegativeIndexMatrix(this.cells, top, bottom, (gridRow, row) => {
      loopNegativeIndexMatrix(gridRow, left, right, (gridCell, col) => {
        callback(gridCell, { row, col });
      });
    });
  }

  /**
   * Scale the rect to the position within the grid
   * @param {DOMRect} clientOrBoundingRect
   * @param {number} margin Offset outside the rect, default 0
   * @returns {DOMRect} gridPosition
   */
  getGridPositionOfRect({ top, right, bottom, left }, margin = 0) {
    top = this.toGridIndex(top - margin);
    right = this.toGridIndex(right + margin - 1);
    bottom = this.toGridIndex(bottom + margin - 1);
    left = this.toGridIndex(left - margin);
    return new window.DOMRect(left, top, right - left, bottom - top);
  }
}

// handle negative row/col values
function loopNegativeIndexMatrix(matrix, start, end, callback) {
  matrix._negativeIndex ??= 0;
  // Shift the array when start is negative
  if (start < matrix._negativeIndex) {
    for (let i = 0; i < matrix._negativeIndex - start; i++) {
      matrix.splice(0, 0, []);
    }
    matrix._negativeIndex = start;
  }

  const startOffset = start - matrix._negativeIndex;
  const endOffset = end - matrix._negativeIndex;
  for (let index = startOffset; index <= endOffset; index++) {
    matrix[index] ??= [];
    callback(matrix[index], index + matrix._negativeIndex);
  }
}
