import AbstractVirtualNode from './abstract-virtual-node';
import { isXHTML, validInputTypes, getElementInternals } from '../../utils';
import { isFocusable, getTabbableElements } from '../../../commons/dom';
import cache from '../cache';

let nodeIndex = 0;

// Style property name -> index into the `_styles` array of every virtual node.
// One short array per node is much smaller than an object keyed by property.
const styleSlots = new Map();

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
    this._styles = null;
    this._computedStyle = null;
    this._isXHTML = parent?._isXHTML ?? isXHTML(node.ownerDocument);

    // we will normalize the type prop for inputs by looking strictly
    // at the attribute and not what the browser resolves the type
    // to be
    if (node.nodeName.toLowerCase() === 'input') {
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
    return this._cache.props ?? (this._cache.props = createProps(this));
  }

  /**
   * Get the value of the given attribute name.
   * @param {String} attrName The name of the attribute.
   * @return {String|null} The value of the attribute or null if the attribute does not exist
   */
  attr(attrName) {
    if (typeof this.actualNode.getAttribute !== 'function') {
      return null;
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
      return false;
    }

    return this.actualNode.hasAttribute(attrName);
  }

  /**
   * Return a list of attribute names for the element.
   * @return {String[]}
   */
  get attrNames() {
    return (
      this._cache.attrNames ??
      (this._cache.attrNames = getAttrNames(this.actualNode))
    );
  }

  /**
   * Return a property of the computed style for this element and cache the result. This is much faster than called `getPropteryValue` every time.
   * @see https://jsperf.com/get-property-value
   * @return {String}
   */
  getComputedStylePropertyValue(property) {
    let slot = styleSlots.get(property);
    if (slot === undefined) {
      slot = styleSlots.size;
      styleSlots.set(property, slot);
    }

    const styles = (this._styles ??= new Array(styleSlots.size));
    const value = styles[slot];
    if (value !== undefined || slot in styles) {
      return value;
    }

    this._computedStyle ??= window.getComputedStyle(this.actualNode);
    return (styles[slot] = this._computedStyle.getPropertyValue(property));
  }

  /**
   * Determine if the element is focusable and cache the result.
   * @return {Boolean} True if the element is focusable, false otherwise.
   */
  get isFocusable() {
    if (!('isFocusable' in this._cache)) {
      this._cache.isFocusable = isFocusable(this.actualNode);
    }
    return this._cache.isFocusable;
  }

  /**
   * Return the list of tabbable elements for this element and cache the result.
   * @return {VirtualNode[]}
   */
  get tabbableElements() {
    if (!('tabbableElements' in this._cache)) {
      this._cache.tabbableElements = getTabbableElements(this);
    }
    return this._cache.tabbableElements;
  }

  /**
   * Return the client rects for this element and cache the result.
   * @return {DOMRect[]}
   */
  get clientRects() {
    if (!('clientRects' in this._cache)) {
      this._cache.clientRects = Array.from(
        this.actualNode.getClientRects()
      ).filter(rect => rect.width > 0);
    }
    return this._cache.clientRects;
  }

  /**
   * Return the bounding rect for this element and cache the result.
   * @return {DOMRect}
   */
  get boundingClientRect() {
    if (!('boundingClientRect' in this._cache)) {
      this._cache.boundingClientRect = this.actualNode.getBoundingClientRect();
    }
    return this._cache.boundingClientRect;
  }

  /**
   * Return the element internals for this element and cache the result.
   * @return {ElementInternals}
   */
  get elementInternals() {
    if (!('elementInternals' in this._cache)) {
      this._cache.elementInternals = getElementInternals(this.actualNode);
    }

    return this._cache.elementInternals;
  }

  set elementInternals(value) {
    this._cache.elementInternals = value;
  }
}

function createProps({ actualNode, _isXHTML, _type }) {
  const { nodeType, nodeName, id, nodeValue } = actualNode;
  // We avoid reading some properties on node types where they won't be
  // relevant to work around issues like #4316.
  const element = nodeType === 1 ? actualNode : {};

  return {
    nodeType,
    nodeName: _isXHTML ? nodeName : nodeName.toLowerCase(),
    id,
    type: _type,
    nodeValue,
    multiple: element.multiple,
    value: element.value,
    selected: element.selected,
    checked: element.checked,
    indeterminate: element.indeterminate
  };
}

function getAttrNames(node) {
  const { attributes, getAttributeNames } = node;
  // if the attributes property is not of type NamedNodeMap
  // then the DOM has been clobbered. E.g. <form><input name="attributes"></form>.
  // We can clone the node to isolate it and then return
  // the attributes
  if (!(attributes instanceof window.NamedNodeMap)) {
    return Array.from(node.cloneNode(false).attributes, attr => attr.name);
  }
  return typeof getAttributeNames === 'function'
    ? node.getAttributeNames()
    : Array.from(attributes, attr => attr.name);
}
