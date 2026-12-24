import AbstractVirtualNode from './abstract-virtual-node';
import { isXHTML, validInputTypes, getElementInternals } from '../../utils';
import { callNative, getNodeName, getNodeType } from '../../utils/native-props';
import { isFocusable, getTabbableElements } from '../../../commons/dom';
import { getStackingOrder } from '../../../commons/dom/create-grid';
import cache from '../cache';

let nodeIndex = 0;

export default class VirtualNode extends AbstractVirtualNode {
  /**
   * Wrap the real node and provide list of the flattened children
   * @param {Node} node the node in question
   * @param {VirtualNode} parent The parent VirtualNode
   * @param {String} shadowId the ID of the shadow DOM to which this node belongs
   */
  constructor(node, parent, shadowId) {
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
    this._cache = {};
    this._isXHTML = isXHTML(node.ownerDocument);

    // we will normalize the type prop for inputs by looking strictly
    // at the attribute and not what the browser resolves the type
    // to be
    if (getNodeName(node).toLowerCase() === 'input') {
      let type = node.getAttribute('type');
      type = this._isXHTML ? type : (type || '').toLowerCase();

      if (!validInputTypes().includes(type)) {
        type = 'text';
      }

      this._type = type;
    }

    cache.get('nodeMap')?.set(node, this);
  }

  // abstract Node properties so we can run axe in DOM-less environments.
  // add to the prototype so memory is shared across all virtual nodes
  get props() {
    if (!this._cache.hasOwnProperty('props')) {
      const { id, nodeValue } = this.actualNode;
      const nodeType = getNodeType(this.actualNode);
      const nodeName = getNodeName(this.actualNode);

      this._cache.props = {
        nodeType,
        nodeName: this._isXHTML ? nodeName : nodeName.toLowerCase(),
        id,
        type: this._type,
        nodeValue
      };

      // We avoid reading these on node types where they won't be relevant
      // to work around issues like #4316.
      if (nodeType === 1) {
        this._cache.props.multiple = this.actualNode.multiple;
        this._cache.props.value = this.actualNode.value;
        this._cache.props.selected = this.actualNode.selected;
        this._cache.props.checked = this.actualNode.checked;
        this._cache.props.indeterminate = this.actualNode.indeterminate;
      }
    }

    return this._cache.props;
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
    const getAttributeNames =
      window.Element?.prototype?.getAttributeNames ??
      this.actualNode.getAttributeNames;
    return (this._cache.attrNames ??= getAttributeNames.call(this.actualNode));
  }

  /**
   * Return a property of the computed style for this element and cache the result. This is much faster than called `getPropteryValue` every time.
   * @see https://jsperf.com/get-property-value
   * @return {String}
   */
  getComputedStylePropertyValue(property) {
    const styles = (this._styles ??= Object.create(null));
    if (!(property in styles)) {
      this._computedStyle ??= window.getComputedStyle(this.actualNode);
      styles[property] = this._computedStyle.getPropertyValue(property);
    }
    return styles[property];
  }

  /**
   * Determine if the element is focusable and cache the result.
   * @return {Boolean} True if the element is focusable, false otherwise.
   */
  get isFocusable() {
    if (!this._cache.hasOwnProperty('isFocusable')) {
      this._cache.isFocusable = isFocusable(this.actualNode);
    }
    return this._cache.isFocusable;
  }

  /**
   * Return the list of tabbable elements for this element and cache the result.
   * @return {VirtualNode[]}
   */
  get tabbableElements() {
    if (!this._cache.hasOwnProperty('tabbableElements')) {
      this._cache.tabbableElements = getTabbableElements(this);
    }
    return this._cache.tabbableElements;
  }

  /**
   * Return the client rects for this element and cache the result.
   * @return {DOMRect[]}
   */
  get clientRects() {
    if (!this._cache.hasOwnProperty('clientRects')) {
      const rects = callNative(this.actualNode, 'getClientRects');
      if (rects.length === 1) {
        const [rect] = rects;
        this._cache.boundingClientRect ??= rect;
        this._cache.clientRects = rect.width > 0 ? [rect] : [];
      } else {
        this._cache.clientRects = Array.from(rects).filter(
          rect => rect.width > 0
        );
      }
    }
    return this._cache.clientRects;
  }

  /**
   * Return the bounding rect for this element and cache the result.
   * @return {DOMRect}
   */
  get boundingClientRect() {
    if (!this._cache.hasOwnProperty('boundingClientRect')) {
      this._cache.boundingClientRect = callNative(
        this.actualNode,
        'getBoundingClientRect'
      );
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
    if (!this._cache.hasOwnProperty('elementInternals')) {
      this._cache.elementInternals = getElementInternals(this.actualNode);
    }

    return this._cache.elementInternals;
  }

  set elementInternals(value) {
    this._cache.elementInternals = value;
  }
}
