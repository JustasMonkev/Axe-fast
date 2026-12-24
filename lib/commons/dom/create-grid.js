import isVisibleOnScreen from './is-visible-on-screen';
import { isHiddenSelf } from './is-hidden-for-everyone';
import { isFixedPositioningContainingBox } from './is-fixed-position';
import { isPointInRect } from '../math/is-point-in-rect';
import VirtualNode from '../../core/base/virtual-node/virtual-node';
import { getNodeFromTree, getScroll, isShadowRoot } from '../../core/utils';
import constants from '../../core/constants';
import cache from '../../core/base/cache';
import assert from '../../core/utils/assert';
import getOverflowHiddenAncestors from './get-overflow-hidden-ancestors';
import { getUnclippedRect } from './get-scroll-region';
import memoize from '../../core/utils/memoize';
import { getRelative } from '../../core/utils/native-props';

const ROOT_LEVEL = 0;
const FLOAT_LEVEL = 0.1;
const DEFAULT_LEVEL = 0.2;
const STACKING_CONTEXT_WILL_CHANGE_PROPERTIES = [
  'transform',
  'opacity',
  'filter',
  'backdrop-filter',
  'mix-blend-mode',
  'clip-path',
  'mask',
  'mask-image',
  'isolation',
  'position',
  'view-transition-name',
  'offset',
  'offset-path',
  '-webkit-box-reflect'
];
const STACKING_CONTEXT_ANIMATED_PROPERTIES = [
  'opacity',
  'transform',
  'translate',
  'rotate',
  'scale',
  'filter',
  'backdropFilter',
  'clipPath'
];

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
    cache.set('gridNodes', []);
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
  const gridNodes = cache.get('gridNodes');
  const isCustomRoot = !parentVNode && root !== document.body;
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
    gridNodes.push(vNode);

    if (isInHiddenTree(vNode) || isHiddenWithContents(vNode)) {
      if (isShadowRoot(node)) {
        createGrid(node.shadowRoot, rootGrid, vNode);
      }
      node = treeWalker.nextNode();
      continue;
    }

    vNode._parentGrid = findParentGrid(vNode);
    const grid = vNode._parentGrid ?? rootGrid;

    const skippedOverflow = hasSkippedOverflow(vNode);
    if (skippedOverflow || isScrollContainer(vNode)) {
      const subGrid = new Grid(vNode);
      if (skippedOverflow) {
        subGrid.skippedOverflow = true;
      }
      vNode._subGrid = subGrid;
    }

    // filter out any elements with 0 width or height
    // (we don't do this before so we can calculate stacking context
    // of parents with 0 width/height)
    if (hasArea(vNode) && isVisibleOnScreen(vNode)) {
      addNodeToGrid(grid, vNode);
      if (isCustomRoot) {
        getStackingOrder(vNode);
      }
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
 * Whether an ancestor hides the node from everyone, so it cannot be in the grid.
 * The visibility of an area depends on its image instead.
 */
function isInHiddenTree(vNode) {
  const { _gridParent: parent } = vNode;
  vNode._isInHiddenTree = parent._isInHiddenTree || isHiddenSelf(parent, true);
  return vNode._isInHiddenTree && vNode.props.nodeName !== 'area';
}

/**
 * Whether the node is hidden together with everything in it. Measuring such a
 * node is slow, as the browser may have skipped its layout until now.
 */
function isHiddenWithContents(vNode) {
  return (
    vNode.props.nodeName !== 'area' &&
    isHiddenSelf(vNode, false) &&
    isHiddenSelf(vNode, true)
  );
}

function hasArea({ boundingClientRect: { width, height } }) {
  return width !== 0 && height !== 0;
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

  // a flex item or gird item with a z-index value other than "auto", that is the parent element display: flex|inline-flex|grid|inline-grid,
  if (zIndex !== 'auto' && isFlexOrGridContainer(parentVNode)) {
    return true;
  }

  return hasStackingContextStyle(vNode);
}

export const hasStackingContextStyle = memoize(
  function hasStackingContextStyleMemoized(vNode) {
    // elements with an opacity value less than 1.
    if (vNode.getComputedStylePropertyValue('opacity') !== '1') {
      return true;
    }

    // elements with a transform value other than "none"
    const transform =
      vNode.getComputedStylePropertyValue('-webkit-transform') ||
      vNode.getComputedStylePropertyValue('-ms-transform') ||
      vNode.getComputedStylePropertyValue('transform') ||
      'none';

    if (transform !== 'none') {
      return true;
    }

    // elements with a mix-blend-mode value other than "normal"
    const mixBlendMode = vNode.getComputedStylePropertyValue('mix-blend-mode');
    if (mixBlendMode && mixBlendMode !== 'normal') {
      return true;
    }

    const hasContextProperty = [
      'filter',
      'backdrop-filter',
      'view-transition-name',
      'offset-path',
      '-webkit-box-reflect',
      '-webkit-mask-box-image-source'
    ].some(property => {
      const value = vNode.getComputedStylePropertyValue(property);
      return value && value !== 'none';
    });
    if (hasContextProperty) {
      return true;
    }

    if (
      vNode.getComputedStylePropertyValue('display') !== 'inline' &&
      isFixedPositioningContainingBox(vNode)
    ) {
      return true;
    }

    // element with a clip-path value other than "none"
    const clipPath = vNode.getComputedStylePropertyValue('clip-path');
    if (clipPath && clipPath !== 'none') {
      return true;
    }

    // element with a mask value other than "none"
    const mask =
      vNode.getComputedStylePropertyValue('-webkit-mask') ||
      vNode.getComputedStylePropertyValue('mask') ||
      'none';
    if (mask !== 'none') {
      return true;
    }

    // element with a mask-image value other than "none"
    const maskImage =
      vNode.getComputedStylePropertyValue('-webkit-mask-image') ||
      vNode.getComputedStylePropertyValue('mask-image') ||
      'none';
    if (maskImage !== 'none') {
      return true;
    }

    // element with a mask-border value other than "none"
    const maskBorder =
      vNode.getComputedStylePropertyValue('-webkit-mask-border') ||
      vNode.getComputedStylePropertyValue('mask-border') ||
      'none';
    if (maskBorder !== 'none') {
      return true;
    }

    // elements with isolation set to "isolate"
    if (vNode.getComputedStylePropertyValue('isolation') === 'isolate') {
      return true;
    }

    if (
      getWillChange(vNode).some(property =>
        STACKING_CONTEXT_WILL_CHANGE_PROPERTIES.includes(property)
      )
    ) {
      return true;
    }

    if (
      canHaveAnimations(vNode) &&
      getStackingContextAnimations(vNode._gridRoot)
        .get(vNode.actualNode)
        ?.includes(vNode.pseudoElement ?? null)
    ) {
      return true;
    }

    // elements with -webkit-overflow-scrolling set to "touch"
    if (
      vNode.getComputedStylePropertyValue('-webkit-overflow-scrolling') ===
      'touch'
    ) {
      return true;
    }

    return false;
  },
  { primitive: true }
);

/**
 * Asking one element is a lot faster than listing all animations of the page
 */
function canHaveAnimations({ actualNode, pseudoElement }) {
  const { getAnimations } = window.Element.prototype;
  return (
    !!pseudoElement ||
    !getAnimations ||
    getAnimations.call(actualNode).length > 0
  );
}

const getStackingContextAnimations = memoize(root => {
  const pseudoElements = new Map();
  const animations =
    typeof root.getAnimations === 'function' ? root.getAnimations() : [];
  for (const { effect } of animations) {
    const isStackingContextAnimation = effect
      ?.getKeyframes()
      .some(keyframe =>
        STACKING_CONTEXT_ANIMATED_PROPERTIES.some(
          property => property in keyframe
        )
      );
    if (isStackingContextAnimation) {
      const { target, pseudoElement } = effect;
      pseudoElements.set(target, [
        ...(pseudoElements.get(target) ?? []),
        pseudoElement
      ]);
    }
  }
  return pseudoElements;
});

/**
 * Determine if element is a flex or grid container.
 * @param {VirtualNode} vNode
 * @return {Boolean}
 */
export function isFlexOrGridContainer(vNode) {
  if (!vNode) {
    return false;
  }

  const display = vNode.getComputedStylePropertyValue('display');
  return ['flex', 'inline-flex', 'grid', 'inline-grid'].includes(display);
}

/**
 * Work out the stacking order of a node that was visited by createGrid.
 * Use vNode._stackingOrder, which keeps the result.
 * @param {VirtualNode} vNode
 * @return {Object[]}
 */
export function getStackingOrder(vNode) {
  return createStackingOrder(vNode, vNode._gridParent, vNode._gridIndex);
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
  let stackingOrder = parentVNode._stackingOrder;
  if (vNode.getComputedStylePropertyValue('display') === 'contents') {
    return stackingOrder;
  }

  // if an element is positioned or creates a stacking context, find the first
  // true stack (not a pseudo stack created from positioned or floated elements
  // without a z-index) and create a new stack at that point (step #5 and step #8)
  // @see https://www.w3.org/TR/CSS2/zindex.html
  const isRealStack = isStackingContext(vNode, parentVNode);
  const isStack =
    isRealStack || vNode.getComputedStylePropertyValue('position') !== 'static';

  if (isStack) {
    const firstPseudo = stackingOrder.findIndex(({ pseudo }) => !!pseudo);
    if (firstPseudo !== -1) {
      stackingOrder = stackingOrder.slice(0, firstPseudo);
    }
  }

  const stackLevel = getStackLevel(vNode, parentVNode, isStack);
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

  // step #8 both real and pseudo stacks get sorted at the same layer
  if (isStack) {
    return DEFAULT_LEVEL;
  }

  // step #5 floating elements that are not positioned and do not create a
  // stacking context are sorted below step #8
  return vNode.getComputedStylePropertyValue('float') !== 'none'
    ? FLOAT_LEVEL
    : null;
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

function isScrollContainer(vNode) {
  return (
    vNode.getComputedStylePropertyValue('overflow') !== 'visible' &&
    !!getScroll(vNode.actualNode)
  );
}

/**
 * Return the grid a node belongs in: the scroll region grid of its parent (or
 * of its containing block, if the node is absolute or fixed), else the grid
 * that parent or containing block belongs in. Falls back to the
 * ancestors when the parent has no _grid, which is only set on nodes added to
 * the grid, so descendants of zero-size, display: contents or hidden nodes
 * still find the right grid. Returns null for the root grid.
 * @param {VirtualNode} vNode
 * @return {Grid|null}
 */
function findParentGrid(vNode) {
  const anchor = getPositioningParent(vNode);
  if (!anchor) {
    return null;
  }
  return (
    anchor._subGrid ??
    anchor._grid ??
    (anchor._parentGrid === undefined
      ? findParentGrid(anchor)
      : anchor._parentGrid)
  );
}

export function getPositioningParent(vNode) {
  const parent = getParent(vNode);
  const position = vNode.getComputedStylePropertyValue('position');
  return parent && (position === 'absolute' || position === 'fixed')
    ? getContainingBlock(parent, position)
    : parent;
}

/**
 * Return the containing block that an absolute or fixed child of vNode is
 * positioned against: vNode if it establishes one, otherwise its nearest
 * ancestor that does, or its topmost ancestor if none do. For a fixed child
 * the topmost ancestor stands in for the viewport, so it shares the grid of
 * root-level fixed elements.
 * @see https://www.w3.org/TR/css-position-3/#absolute-cb
 * @see https://www.w3.org/TR/css-position-3/#fixed-cb
 * @param {VirtualNode} vNode
 * @param {String} position The child's position, "absolute" or "fixed"
 * @return {VirtualNode}
 */
const getContainingBlock = memoize(
  function getContainingBlockMemoized(vNode, position) {
    const parent = getParent(vNode);
    if (!parent) {
      return vNode;
    }
    if (position === 'fixed' && isFixedPositioningContainingBox(vNode)) {
      return vNode;
    }
    if (position === 'absolute' && isAbsolutePositioningContainingBox(vNode)) {
      return vNode;
    }
    return getContainingBlock(parent, position);
  },
  { primitive: true }
);

/**
 * Return the parent of a node in the tree, or its DOM parent if the tree is
 * rooted below it. An SVG in IE11 has no parentElement, only a parentNode.
 * @param {VirtualNode} vNode
 * @return {VirtualNode|undefined}
 */
function getParent(vNode) {
  if (vNode.parent) {
    return vNode.parent;
  }

  return getNodeFromTree(
    vNode.actualNode.parentElement || vNode.actualNode.parentNode
  );
}

/**
 * Determine if an element establishes an absolute positioning containing
 * block for its position: absolute descendants.
 * @see https://www.w3.org/TR/css-position-3/#absolute-cb
 * @param {VirtualNode} vNode
 * @return {Boolean}
 */
function isAbsolutePositioningContainingBox(vNode) {
  // positioned elements (relative, absolute, fixed or sticky)
  if (vNode.getComputedStylePropertyValue('position') !== 'static') {
    return true;
  }

  // position in will-change, which hints at a non-static position
  if (getWillChange(vNode).includes('position')) {
    return true;
  }

  // anything that contains fixed descendants also contains absolute ones
  return isFixedPositioningContainingBox(vNode);
}

/**
 * Return the properties listed in an element's will-change value.
 * @param {VirtualNode} vNode
 * @return {String[]}
 */
function getWillChange(vNode) {
  return vNode
    .getComputedStylePropertyValue('will-change')
    .split(',')
    .map(property => property.trim());
}

function hasSkippedOverflow(vNode) {
  if (
    !vNode.children.some(isElementNode) ||
    vNode.getComputedStylePropertyValue('content-visibility') !== 'auto'
  ) {
    return false;
  }

  return hasSkippedContentOutside(vNode, vNode.boundingClientRect);
}

function isElementNode({ props }) {
  return props.nodeType === 1;
}

function hasSkippedContentOutside(vNode, sectionRect) {
  return vNode.children.some(child => {
    if (child.props.nodeType !== 1) {
      return false;
    }
    if (isSkippedContent(child.actualNode)) {
      const rect = child.boundingClientRect;
      if (
        rect.top < sectionRect.top - 1 ||
        rect.right > sectionRect.right + 1 ||
        rect.bottom > sectionRect.bottom + 1 ||
        rect.left < sectionRect.left - 1
      ) {
        return true;
      }
    } else if (child.getComputedStylePropertyValue('display') !== 'contents') {
      return false;
    }
    return (
      child.getComputedStylePropertyValue('overflow') === 'visible' &&
      hasSkippedContentOutside(child, sectionRect)
    );
  });
}

function isSkippedContent(node) {
  const { checkVisibility } = window.Element.prototype;
  return (
    !!checkVisibility?.call(node) &&
    !checkVisibility.call(node, { contentVisibilityAuto: true })
  );
}

/**
 * Find the positioned elements that fill a container without being in the grid.
 * Few pages need this, so it waits until the first question about them.
 */
export function addUnrenderedLayers() {
  const gridNodes = cache.get('gridNodes');
  cache.set('gridNodes', []);
  gridNodes?.forEach(addUnrenderedLayer);
}

function addUnrenderedLayer(vNode) {
  const position = vNode.getComputedStylePropertyValue('position');
  if (position !== 'absolute' && position !== 'fixed') {
    return;
  }

  const container = getPositioningParent(vNode);
  if (
    !container ||
    (container._grid &&
      !container._subGrid?.skippedOverflow &&
      !container._filledContainer)
  ) {
    return;
  }

  const { actualNode } = container;
  const [clientTop, clientLeft, clientWidth, clientHeight] = [
    'clientTop',
    'clientLeft',
    'clientWidth',
    'clientHeight'
  ].map(name => getRelative(actualNode, name));
  const rect = vNode.boundingClientRect;
  const containerRect = container.boundingClientRect;
  const isAtTop = Math.abs(rect.top - containerRect.top - clientTop) < 1;
  if (
    Math.round(rect.height) !== clientHeight ||
    (rect.height !== 0 && !isAtTop)
  ) {
    return;
  }

  (container._unrenderedLayers ??= []).push(vNode);
  const left = containerRect.left + clientLeft;
  if (
    isAtTop &&
    rect.left < left + 1 &&
    rect.right > left + clientWidth - 1 &&
    !/^matrix\(([^,]+,){3} 0,/.test(
      vNode.getComputedStylePropertyValue('transform')
    ) &&
    !vNode.actualNode.textContent.trim()
  ) {
    vNode._filledContainer = container;
  }
}

/**
 * Add a node to every cell of the grid it intersects with.
 * @param {Grid}
 * @param {VirtualNode}
 */
function addNodeToGrid(grid, vNode) {
  const isClipped = getOverflowHiddenAncestors(vNode).length > 0;
  for (const clientRect of vNode.clientRects) {
    // ignore any rects that are outside the bounds of overflow hidden ancestors
    const visibleRect = isClipped
      ? getUnclippedRect(vNode, clientRect)
      : clientRect;

    if (!visibleRect) {
      continue;
    }

    if (isClipped) {
      vNode._gridClientRects ??= [];
      vNode._gridClientRects.push(visibleRect);
    }

    // save a reference to where this element is in the grid so we
    // can find it even if it's in a subgrid
    vNode._grid ??= grid;
    grid.addNode(vNode, visibleRect);
  }
}

class Grid {
  constructor(container = null) {
    this.container = container;
    this.cells = [];
    this._edges = null;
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
    assert(this._edges, 'Grid does not have cells added');
    const rowIndex = this.toGridIndex(y);
    const colIndex = this.toGridIndex(x);
    assert(
      isPointInRect({ y: rowIndex, x: colIndex }, this._edges),
      'Element midpoint exceeds the grid bounds'
    );
    const row = this.cells[rowIndex - this.cells._negativeIndex] ?? [];
    return row[colIndex - row._negativeIndex] ?? [];
  }

  /**
   * Add a node to all cells that its client or bounding rect touches
   * @param {VirtualNode} vNode
   * @param {DOMRect} rect
   */
  addNode(vNode, rect) {
    const { cells } = this;
    const gridPosition = this.getGridPositionOfRect(addRectEdges(vNode, rect));
    const { left, right, top, bottom } = gridPosition;
    this.growBoundaries(gridPosition);
    shiftNegativeIndex(cells, top);
    for (let row = top; row <= bottom; row++) {
      const cols = (cells[row - cells._negativeIndex] ??= []);
      shiftNegativeIndex(cols, left);
      for (let col = left; col <= right; col++) {
        const cell = (cols[col - cols._negativeIndex] ??= []);
        if (cell[cell.length - 1] !== vNode) {
          cell.push(vNode);
        }
      }
    }
  }

  growBoundaries({ left, right, top, bottom }) {
    const edges = this._edges;
    if (!edges) {
      this.setBoundaries({ left, right, top, bottom });
    } else if (
      left < edges.left ||
      right > edges.right ||
      top < edges.top ||
      bottom > edges.bottom
    ) {
      this.setBoundaries({
        left: Math.min(edges.left, left),
        right: Math.max(edges.right, right),
        top: Math.min(edges.top, top),
        bottom: Math.max(edges.bottom, bottom)
      });
    }
  }

  /**
   * Numbers are a lot faster to read than the sides of a DOMRect
   */
  setBoundaries(edges) {
    const { left, right, top, bottom } = edges;
    this._edges = edges;
    this.boundaries = new window.DOMRect(left, top, right - left, bottom - top);
  }

  /**
   * List the cells within the gridPosition rect that nodes were added to
   * @param {Object} gridPosition
   * @returns {Array<Array<VirtualNode>>}
   */
  getCells(gridPosition) {
    const { left, right, top, bottom } = gridPosition;
    const { cells } = this;
    const foundCells = [];
    this.growBoundaries(gridPosition);
    for (let row = top; row <= bottom; row++) {
      const cols = cells[row - cells._negativeIndex];
      for (let col = left; cols && col <= right; col++) {
        const cell = cols[col - cols._negativeIndex];
        if (cell?.length) {
          foundCells.push(cell);
        }
      }
    }
    return foundCells;
  }

  /**
   * Loop over all cells within the gridPosition rect
   * @param {Object} gridPosition
   * @param {Function} callback
   */
  loopGridPosition(gridPosition, callback) {
    const { left, right, top, bottom } = gridPosition;
    this.growBoundaries(gridPosition);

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
   * @returns {Object} gridPosition
   */
  getGridPositionOfRect({ top, right, bottom, left }, margin = 0) {
    top = this.toGridIndex(top - margin);
    right = this.toGridIndex(right + margin - 1);
    bottom = this.toGridIndex(bottom + margin - 1);
    left = this.toGridIndex(left - margin);
    return {
      left: Math.min(left, right),
      right: Math.max(left, right),
      top: Math.min(top, bottom),
      bottom: Math.max(top, bottom)
    };
  }
}

/**
 * Keep the rounded edges of the rect to find out which nodes are at a point
 */
function addRectEdges(vNode, { left, top, right, bottom }) {
  const edges = (vNode._flooredEdges ??= []);
  edges.push(
    Math.floor(left),
    Math.floor(top),
    Math.floor(right),
    Math.floor(bottom)
  );
  return { left, top, right, bottom };
}

// Shift the array when start is negative
function shiftNegativeIndex(matrix, start) {
  matrix._negativeIndex ??= 0;
  if (start < matrix._negativeIndex) {
    for (let i = 0; i < matrix._negativeIndex - start; i++) {
      matrix.splice(0, 0, []);
    }
    matrix._negativeIndex = start;
  }
}

// handle negative row/col values
function loopNegativeIndexMatrix(matrix, start, end, callback) {
  shiftNegativeIndex(matrix, start);
  const startOffset = start - matrix._negativeIndex;
  const endOffset = end - matrix._negativeIndex;
  for (let index = startOffset; index <= endOffset; index++) {
    matrix[index] ??= [];
    callback(matrix[index], index + matrix._negativeIndex);
  }
}
