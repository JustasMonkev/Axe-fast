import AbstractVirtualNode from './abstract-virtual-node';
import { isXHTML, validInputTypes, getElementInternals } from '../../utils';
import { callNative, getNodeName, getNodeType } from '../../utils/native-props';
import { isFocusable, getTabbableElements } from '../../../commons/dom';
import { getStackingOrder } from '../../../commons/dom/create-grid';
import cache from '../cache';

let nodeIndex = 0;
const styleSlots = Object.create(null);
let styleSlotCount = 0;

export default class VirtualNode extends AbstractVirtualNode {
  /**
   * Wrap the real node and provide list of the flattened children
   * @param {Node} node the node in question
   * @param {VirtualNode} parent The parent VirtualNode
   * @param {String} shadowId the ID of the shadow DOM to which this node belongs
   * @param {String} [nodeName] the node name of the node
   */
  constructor(node, parent, shadowId, nodeName = getNodeName(node)) {
    super();
    this.shadowId = shadowId;
    this.children = [];
    this.actualNode = node;
    this.parent = parent;

    if (!parent) {
      nodeIndex = 0;
    }
    this.nodeIndex = nodeIndex++;

    this._isHidden = null; // will be populated by axe.utils.isHidden
    this._styles = undefined;
    this._computedStyle = undefined;
    this._isXHTML = parent?._isXHTML ?? isXHTML(node.ownerDocument);

    this._cache = {
      props: new NodeProps(this, nodeName),
      attrNames: undefined,
      isFocusable: undefined,
      tabbableElements: undefined,
      clientRects: undefined,
      boundingClientRect: null,
      getBackgroundColor: undefined,
      backgroundAlpha: undefined,
      backgroundRect: undefined,
      scrollableRect: undefined,
      hasUnrenderedPseudo: undefined
    };

    this._gridRoot = undefined;
    this._gridIndex = undefined;
    this._gridParent = undefined;
    this._cachedStackingOrder = undefined;
    this._parentGrid = undefined;
    this._subGrid = undefined;
    this._grid = undefined;
    this._gridClientRects = undefined;
    this._bounds = undefined;
    this._backdrop = undefined;
    this._isPaintedInTreeOrder = undefined;
    this._hasPlainBackdrop = undefined;
    this._isEmptyOverlay = undefined;
    this._stackingContext = undefined;
    this._flooredEdges = undefined;
    this._isInHiddenTree = undefined;
    this._isInFixedTree = undefined;
    this._canBePulledBack = undefined;
    this._hasFilledText = undefined;
    this._positionOrder = undefined;
    this._isFloated = undefined;
    this._pseudoHost = undefined;
    this._role = undefined;
    this._resolvedRoles = undefined;
    this._filledContainer = undefined;
    this._isDisabled = undefined;
    this._inDisabledFieldset = undefined;

    cache.get('nodeMap')?.set(node, this);
  }

  // abstract Node properties so we can run axe in DOM-less environments.
  // add to the prototype so memory is shared across all virtual nodes
  get props() {
    return (this._cache.props ??= new NodeProps(
      this,
      getNodeName(this.actualNode)
    ));
  }

  /**
   * Get the value of the given attribute name.
   * @param {String} attrName The name of the attribute.
   * @return {String|null} The value of the attribute or null if the attribute does not exist
   */
  attr(attrName) {
    if (typeof this.actualNode.getAttribute !== 'function') {
      return this.actualNode.getAttribute
        ? callNative(this.actualNode, 'getAttribute', attrName)
        : null;
    }

    return this.actualNode.getAttribute(attrName);
  }

  /**
   * Determine if the element has the given attribute.
   * @param {String} attrName The name of the attribute
   * @return {Boolean} True if the element has the attribute, false otherwise.
   */
  hasAttr(attrName) {
    if (typeof this.actualNode.hasAttribute !== 'function') {
      return (
        !!this.actualNode.hasAttribute &&
        callNative(this.actualNode, 'hasAttribute', attrName)
      );
    }

    return this.actualNode.hasAttribute(attrName);
  }

  /**
   * Return a list of attribute names for the element.
   * @return {String[]}
   */
  get attrNames() {
    return (this._cache.attrNames ??= (
      window.Element?.prototype?.getAttributeNames ??
      this.actualNode.getAttributeNames
    ).call(this.actualNode));
  }

  /**
   * Return a property of the computed style for this element and cache the result. This is much faster than called `getPropteryValue` every time.
   * @see https://jsperf.com/get-property-value
   * @return {String}
   */
  getComputedStylePropertyValue(property) {
    const slot = (styleSlots[property] ??= styleSlotCount++);
    const styles = (this._styles ??= []);
    let value = styles[slot];
    if (value === undefined && !(slot in styles)) {
      this._computedStyle ??= window.getComputedStyle(this.actualNode);
      value = styles[slot] = this._computedStyle.getPropertyValue(property);
    }
    return value;
  }

  /**
   * Determine if the element is focusable and cache the result.
   * @return {Boolean} True if the element is focusable, false otherwise.
   */
  get isFocusable() {
    return (this._cache.isFocusable ??= isFocusable(this.actualNode));
  }

  /**
   * Return the list of tabbable elements for this element and cache the result.
   * @return {VirtualNode[]}
   */
  get tabbableElements() {
    return (this._cache.tabbableElements ??= getTabbableElements(this));
  }

  /**
   * Return the client rects for this element and cache the result.
   * @return {DOMRect[]}
   */
  get clientRects() {
    if (!this._cache.clientRects) {
      readClientRects(this);
    }
    return this._cache.clientRects;
  }

  /**
   * Return the bounding rect for this element and cache the result.
   * @return {DOMRect}
   */
  get boundingClientRect() {
    if (this._cache.boundingClientRect === null) {
      this._cache.boundingClientRect =
        readSingleRect(this) ??
        callNative(this.actualNode, 'getBoundingClientRect');
    }
    return this._cache.boundingClientRect;
  }

  /**
   * Return the stacking order of an element visited by createGrid and cache the result.
   * @return {Object[]}
   */
  get _stackingOrder() {
    return (this._cachedStackingOrder ??= getStackingOrder(this));
  }

  set _stackingOrder(value) {
    this._cachedStackingOrder = value;
  }

  /**
   * Return the element internals for this element and cache the result.
   * @return {ElementInternals}
   */
  get elementInternals() {
    if (
      !('elementInternals' in this._cache) &&
      this.props.nodeName.includes('-')
    ) {
      this._cache.elementInternals = getElementInternals(this.actualNode);
    }

    return this._cache.elementInternals;
  }

  set elementInternals(value) {
    this._cache.elementInternals = value;
  }
}

/**
 * Cache the client rects that have a width
 * @returns {DOMRect|undefined} The client rect of an element that has only one
 */
function readClientRects({ actualNode, _cache }) {
  const rects = callNative(actualNode, 'getClientRects');
  const { length } = rects;
  let rect;
  _cache.clientRects = [];
  for (let i = 0; i < length; i++) {
    rect = rects[i];
    if (rect.width > 0) {
      _cache.clientRects.push(rect);
    }
  }
  return length === 1 ? rect : undefined;
}

/**
 * The only client rect of an element is also its bounding rect, and rules ask
 * for both. Pages can replace the methods, which makes them unrelated.
 */
function readSingleRect(vNode) {
  const { actualNode } = vNode;
  const { getBoundingClientRect, getClientRects } =
    window.Element?.prototype ?? {};
  if (
    !cache.get('isRunning') ||
    vNode._cache.clientRects ||
    actualNode.getBoundingClientRect !== getBoundingClientRect ||
    actualNode.getClientRects !== getClientRects ||
    !cache.get('hasNativeRects', hasNativeRects)
  ) {
    return undefined;
  }
  return readClientRects(vNode);
}

function hasNativeRects() {
  const { getBoundingClientRect, getClientRects } = window.Element.prototype;
  return [getBoundingClientRect, getClientRects].every(method =>
    Function.prototype.toString.call(method).includes('[native code]')
  );
}

class NodeProps {
  constructor({ actualNode, _isXHTML }, nodeName) {
    const nodeType = getNodeType(actualNode);
    const lowerCaseName = nodeName.toLowerCase();
    // We avoid reading some props on node types where they won't be relevant
    // to work around issues like #4316.
    const source = nodeType === 1 ? actualNode : {};

    this._node = actualNode;
    this._nodeValue = undefined;
    this.nodeType = nodeType;
    this.nodeName = _isXHTML ? nodeName : lowerCaseName;
    this.type =
      lowerCaseName === 'input'
        ? getInputType(actualNode, _isXHTML)
        : undefined;
    this.multiple = source.multiple;
    this.value = source.value;
    this.selected = source.selected;
    this.checked = source.checked;
    this.indeterminate = source.indeterminate;
  }

  get id() {
    return this._node.id;
  }

  get nodeValue() {
    return (this._nodeValue ??= this._node.nodeValue);
  }
}

/**
 * We normalize the type prop for inputs by looking strictly at the attribute
 * and not what the browser resolves the type to be
 */
function getInputType(node, isXHTMLNode) {
  const attr = node.getAttribute('type');
  const type = isXHTMLNode ? attr : (attr || '').toLowerCase();
  return validInputTypes().includes(type) ? type : 'text';
}
