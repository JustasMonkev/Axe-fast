import getRootNode from './get-root-node';
import idrefTokens from './idref-tokens';
import { nodeLookup, getNodeFromTree } from '../../core/utils';
import { getRelative } from '../../core/utils/native-props';
import standards from '../../standards';

/**
 * Get elements referenced via a space-separated token attribute or AOM property;
 * it will insert `null` for any Element that is not found
 * @method getResolvedRefs
 * @memberof axe.commons.dom
 * @instance
 * @param  {HTMLElement|Node|VirtualNode} node
 * @param  {String} attr The attribute name to get the value of. Use the ARIA attr name even if getting values from AOM properties.
 * @param {Object} [options]
 * @param {Boolean} [options.self=true] If the resolved refs should include the passed in node if the attr references its own id
 * @return {Array<VirtualNodes|null>} Array of mixed values: Virtual Nodes or `null` if not found
 *
 * NOTE: When in a shadow DOM environment: ID refs (even for slotted content)
 * refer to the document in which the element is considered to be in the
 * "light DOM". Therefore, we use getElementById on the root node and not QSA
 * on the flattened tree to dereference idrefs.
 *
 */
export default function getResolvedRefs(node, attr, options = {}) {
  const { self = true } = options;
  const { vNode, domNode } = nodeLookup(node);

  try {
    const attrValue = getIdrefsValue(vNode, attr);
    if (!attrValue) {
      return [];
    }

    let refs;

    if (typeof attrValue === 'string') {
      const doc = getRootNode(domNode);
      const ids =
        standards.ariaAttrs[attr]?.type === 'idref'
          ? [attrValue.replace(/^[\t\n\f\r ]+|[\t\n\f\r ]+$/g, '')]
          : (idrefTokens(attrValue) ?? ['']);
      refs = ids.map(id => doc.getElementById(id));
    } else {
      // already resolved node refs
      refs = attrValue.nodeType ? [attrValue] : Array.from(attrValue);
    }

    if (!self) {
      refs = refs.filter(n => n !== domNode);
    }
    return refs.map(n => {
      const virtualNode = getNodeFromTree(n);
      return virtualNode ? virtualNode : null;
    });
  } catch (cause) {
    throw new TypeError('Cannot resolve id references for non-DOM nodes', {
      cause
    });
  }
}

function getIdrefsValue(vNode, attr) {
  const { prop } = standards.ariaAttrs[attr] ?? {};
  const attrValue = vNode.attr(attr);

  if (attrValue) {
    return attrValue;
  }

  // get prop value first as setting idrefs can result in empty attribute values
  // e.g. el.ariaLabelledByElements = [label]; el.getAttribute('aria-labelledby') === ''
  if (prop && vNode.actualNode) {
    const propValue = getRelative(vNode.actualNode, prop);
    // the prop could be undefined in IE11
    if (propValue !== null && propValue !== undefined) {
      return propValue;
    }
  }

  if (attrValue !== null) {
    return attrValue;
  }

  if (prop && vNode.elementInternals) {
    const internalsValue = vNode.elementInternals[prop];
    if (internalsValue !== null && internalsValue !== undefined) {
      return internalsValue;
    }
  }

  return null;
}
