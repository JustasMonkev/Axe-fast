import * as dom from '../../commons/dom';
import { hasChildTextNodes } from '../../commons/dom/has-content-virtual';
import { getRole, getAriaValue } from '../../commons/aria';
import * as standards from '../../commons/standards';
import matches from '../../commons/matches';
import cache from '../../core/base/cache';
import { getNodeFromTree } from '../../core/utils';

const implicitAriaLiveRoles = ['alert', 'log', 'status'];

export default function regionEvaluate(node, options, virtualNode) {
  this.data({
    isIframe: ['iframe', 'frame'].includes(virtualNode.props.nodeName)
  });

  const regionlessNodes = cache.get('regionlessNodes', () =>
    getRegionlessNodes(options)
  );

  return !regionlessNodes.has(virtualNode);
}

function getRegionlessNodes(options) {
  const landmarkRoles = standards.getAriaRolesByType('landmark');
  const elms = [];
  findRegionlessElms(axe._tree[0], { options, landmarkRoles, elms });

  const regionlessNodes = new Set();
  for (let vNode of elms) {
    // Find first parent marked as having region descendant (or body) and
    // return the node right before it as the "outer" element
    while (
      vNode.parent &&
      !vNode.parent._hasRegionDescendant &&
      vNode.parent.actualNode !== document.body
    ) {
      vNode = vNode.parent;
    }
    regionlessNodes.add(vNode);
  }
  return regionlessNodes;
}

/**
 * Add all visible elements not wrapped inside a landmark or skiplink to the
 * elements of the search
 */
function findRegionlessElms(virtualNode, search) {
  const node = virtualNode.actualNode;
  // End recursion if the element is...
  // - a landmark
  // - a skiplink
  // - hidden content
  if (
    getRole(virtualNode) === 'button' ||
    isRegion(virtualNode, search) ||
    ['iframe', 'frame'].includes(virtualNode.props.nodeName) ||
    (dom.isSkipLink(virtualNode.actualNode) &&
      dom.getElementByReference(virtualNode.actualNode, 'href')) ||
    isLinkToFollowingMain(virtualNode) ||
    !dom.isVisibleToScreenReaders(node)
  ) {
    // Mark each parent node as having region descendant
    let vNode = virtualNode;
    while (vNode && !vNode._hasRegionDescendant) {
      vNode._hasRegionDescendant = true;
      vNode = vNode.parent;
    }
    // iframes are counted as regionless here, but parent tree should treat them as having content
    // after method makes iframes count as regions
    // this means siblings to iframes will fail, not the parent that contains an iframe and other children
    if (['iframe', 'frame'].includes(virtualNode.props.nodeName)) {
      search.elms.push(virtualNode);
    }

    // Return the node is a content element. Ignore any direct text children
    // of body so we don't report body as being outside of a landmark.
    // @see https://github.com/dequelabs/axe-core/issues/2049
  } else if (
    node !== document.body &&
    dom.hasContent(node, /* noRecursion: */ true) &&
    !isShallowlyHidden(virtualNode)
  ) {
    search.elms.push(virtualNode);

    // Recursively look at all child elements
  } else {
    for (const child of virtualNode.children) {
      if (child.props.nodeType === 1) {
        findRegionlessElms(child, search);
      }
    }
  }
}

function isLinkToFollowingMain(virtualNode) {
  const node = virtualNode.actualNode;
  if (
    virtualNode.props.nodeName !== 'a' ||
    getRole(virtualNode) !== 'link' ||
    virtualNode.hasAttr('download') ||
    String(node.href).split('#')[0] !== window.location.href.split('#')[0]
  ) {
    return false;
  }

  const windowName =
    virtualNode.attr('target') ??
    cache.get(
      'regionBaseTarget',
      () => document.querySelector('base[target]')?.target ?? ''
    );
  if (!['', '_self'].includes(windowName.toLowerCase())) {
    return false;
  }

  let target;
  try {
    target = getNodeFromTree(dom.getElementByReference(node, 'href'));
  } catch {
    return false;
  }

  return (
    !!target &&
    getRole(target) === 'main' &&
    dom.isVisibleToScreenReaders(target) &&
    node.compareDocumentPosition(target.actualNode) ===
      node.DOCUMENT_POSITION_FOLLOWING
  );
}

function isShallowlyHidden(virtualNode) {
  // The element itself is not visible to screen readers, but its descendants might be
  return (
    ['none', 'presentation'].includes(getRole(virtualNode)) &&
    !hasChildTextNodes(virtualNode)
  );
}

// Check if the current element is a landmark
function isRegion(virtualNode, { options, landmarkRoles }) {
  const role = getRole(virtualNode);
  const ariaLive = getAriaValue(virtualNode, 'aria-live').value ?? '';

  // Ignore content inside of aria-live
  if (
    ['assertive', 'polite'].includes(ariaLive) ||
    implicitAriaLiveRoles.includes(role)
  ) {
    return true;
  }

  // Check if the node matches a landmark role
  if (landmarkRoles.includes(role)) {
    return true;
  }

  // Check if node matches an option
  if (options.regionMatcher && matches(virtualNode, options.regionMatcher)) {
    return true;
  }

  return false;
}
