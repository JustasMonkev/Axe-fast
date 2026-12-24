import { getVirtualNode } from '../../core/utils';
import { getRelative } from '../../core/utils/native-props';
import standards from '../../standards';

const idrefTypes = ['idref', 'idrefs'];

/**
 * Get the value of an ARIA attribute, property, or ElementInternal
 * @method getAriaValue
 * @memberof axe.commons.aria
 * @instance
 * @param {Node|Element|VirtualNode} node
 * @param {String} attrName The ARIA attribute name to get the value of. Use the ARIA attr name even if getting values from properties.
 * @param {Object} [options]
 * @param {Boolean} [options.lowercase=false] toLowerCase the value
 * @return {{value: String|null, source: String|null}} value
 */
export default function getAriaValue(node, attrName, options = {}) {
  const attrStandard = standards.ariaAttrs[attrName];
  if (!attrStandard) {
    return { value: null, source: null };
  }

  const vNode = getVirtualNode(node);
  // resolve attr first in order to capture the string value of idref(s) attributes if present
  let source = 'attribute';
  let value = getAttributeValue(vNode, attrStandard, attrName);
  if (value === null || value === undefined) {
    source = 'property';
    value = getPropertyValue(vNode, attrStandard);
  }
  if (value === null || value === undefined) {
    source = 'internals';
    value = getInternalValue(vNode, attrStandard);
  }
  if (value === null || value === undefined) {
    return { value: null, source: null };
  }

  return { value: toText(value, attrStandard, options), source };
}

function toText(value, { type, caseInsensitive }, { lowercase }) {
  if (typeof value === 'string') {
    // string types (like aria-label) should not be trimmed
    const text = type === 'string' ? value : value.trim();
    return lowercase || caseInsensitive ? text.toLowerCase() : text;
  }
  if (value instanceof window.Node) {
    return value.nodeName;
  }
  // already resolved node refs
  const nodeNames = Array.from(value).map(({ nodeName }) => nodeName);
  return `[${nodeNames.join(',')}]`;
}

function getAttributeValue(vNode, attrStandard, attrName) {
  const { type } = attrStandard;
  const value = vNode.attr(attrName);

  // setting an ARIA idref(s) prop value can result in empty attribute values, so we'll need extra processing for idref(s)
  // e.g. el.ariaLabelledByElements = [label]; el.getAttribute('aria-labelledby') === ''
  if (!idrefTypes.includes(type)) {
    return value;
  }

  // return the idref(s) attribute if it is not empty
  if (!!value) {
    return value;
  }

  // return null for the attribute if the value is empty but the idref(s) prop is not
  const propValue = getPropertyValue(vNode, attrStandard);
  const propEmpty = Array.isArray(propValue) ? propValue.length : !!propValue;
  return propEmpty ? null : value;
}

function getPropertyValue({ actualNode, props }, { prop }) {
  if (!prop || !actualNode) {
    return null;
  }
  return props.nodeName === 'form'
    ? getRelative(actualNode, prop)
    : actualNode[prop];
}

function getInternalValue({ elementInternals }, { prop }) {
  return prop && elementInternals ? elementInternals[prop] : null;
}
