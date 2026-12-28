import queryDom from './query-dom';
import {
  getScroll,
  closest,
  getRootNode,
  escapeSelector
} from '../../core/utils';
import getBounds from '../math/get-bounds';
import rectsOverlap from '../math/rects-overlap';
import getOverflowHiddenAncestors from './get-overflow-hidden-ancestors';
import noteSkippedContents from './note-skipped-contents';
import { getClipRect, getOverflowRect } from './get-scroll-region';
import getAriaValue from '../aria/get-aria-value';

const clipRegex =
  /rect\s*\(([0-9]+)px,?\s*([0-9]+)px,?\s*([0-9]+)px,?\s*([0-9]+)px\s*\)/;
const clipPathRegex = /(\w+)\((\d+)/;
const hiddenNodeNames = ['style', 'script', 'noscript', 'template'];

/**
 * Determine if an element is natively hidden
 * @param {VirtualNode} vNode
 * @return {Boolean}
 */
export function nativelyHidden(vNode) {
  return hiddenNodeNames.includes(vNode.props.nodeName);
}

/**
 * Determine if an element is hidden using the display property
 * @param {VirtualNode} vNode
 * @return {Boolean}
 */
export function displayHidden(vNode) {
  // Firefox's user-agent always sets `area` element
  // to `display:none` so we can't rely on it to
  // check for hidden
  if (vNode.props.nodeName === 'area') {
    return false;
  }

  return vNode.getComputedStylePropertyValue('display') === 'none';
}

/**
 * Determine if an element is hidden using the visibility property. Visibility is only applicable for the node itself (and not any ancestors)
 * @param {VirtualNode} vNode
 * @param {Object} [options]
 * @param {Boolean} [options.isAncestor] If this function is being called on an ancestor for the target node
 * @return {Boolean}
 */
export function visibilityHidden(vNode, { isAncestor } = {}) {
  // because the parent can be hidden, and the child visible we
  // have to ignore visibility on ancestors. we don't need to look
  // at the parent either, because visibility inherits
  if (isAncestor) {
    return false;
  }
  const visibility = vNode.getComputedStylePropertyValue('visibility');
  return visibility === 'hidden' || visibility === 'collapse';
}

/**
 * Determine if an element is hidden using the content-visibility property
 * @param {VirtualNode} vNode
 * @return {Boolean}
 */
export function contentVisibiltyHidden(vNode, { isAncestor } = {}) {
  // content-visibility only applies to descendants
  // and does not hide the node with the property
  if (!isAncestor) {
    return false;
  }
  const value = vNode.getComputedStylePropertyValue('content-visibility');
  if (value === 'auto') {
    noteSkippedContents(vNode);
  }
  return value === 'hidden';
}

/**
 * Determine if an element is hidden using the aria-hidden attribute
 * @param {VirtualNode} vNode
 * @return {Boolean}
 */
export function ariaHidden(vNode) {
  return (
    getAriaValue(vNode, 'aria-hidden').value === 'true' &&
    !isTopLevelRoot(vNode)
  );
}

/**
 * Determine if an element is hidden by making the opacity 0
 * @param {VirtualNode} vNode
 * @return {Boolean}
 */
export function opacityHidden(vNode) {
  return vNode.getComputedStylePropertyValue('opacity') === '0';
}

/**
 * Determine if an element is hidden by using scroll and dimensions
 * @param {VirtualNode} vNode
 * @return {Boolean}
 */
export function scrollHidden(vNode) {
  const overflow = vNode.getComputedStylePropertyValue('overflow');
  if (overflow === 'visible' || overflow === 'hidden') {
    return false;
  }

  const elHeight = parseInt(vNode.getComputedStylePropertyValue('height'));
  const elWidth = parseInt(vNode.getComputedStylePropertyValue('width'));

  return (elHeight === 0 || elWidth === 0) && !!getScroll(vNode);
}

/**
 * Determine if an element is hidden by using overflow: hidden.
 * @param {VirtualNode} vNode
 * @return {Boolean}
 */
export function overflowHidden(vNode, { isAncestor } = {}) {
  // an ancestor that is hidden outside an overflow
  // does not mean that a descendant is also hidden
  // since the descendant can reposition itself to be
  // in view of the overflow:hidden ancestor
  if (isAncestor) {
    return false;
  }

  // a node with position fixed cannot be hidden by an overflow
  // ancestor, even when that ancestor uses a non-static position
  if (vNode.getComputedStylePropertyValue('position') === 'fixed') {
    return false;
  }

  for (const node of getOverflowHiddenAncestors(vNode)) {
    const nodeRect = getOverflowRect(node);
    if (
      nodeRect.width < 2 ||
      nodeRect.height < 2 ||
      !rectsOverlap(getBounds(vNode), getClipRect(vNode, node))
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Determines if an element is hidden with a clip or clip-path technique
 * @param {VirtualNode} vNode
 * @return {Boolean}
 */
export function clipHidden(vNode) {
  const position = vNode.getComputedStylePropertyValue('position');
  if (position === 'fixed' || position === 'absolute') {
    const matchesClip = vNode
      .getComputedStylePropertyValue('clip')
      .match(clipRegex);
    if (matchesClip) {
      return (
        matchesClip[3] - matchesClip[1] <= 0 &&
        matchesClip[2] - matchesClip[4] <= 0
      );
    }
  }

  const clipPath = vNode.getComputedStylePropertyValue('clip-path');
  const matchesClipPath = clipPath !== 'none' && clipPath.match(clipPathRegex);
  if (matchesClipPath) {
    const type = matchesClipPath[1];
    const value = parseInt(matchesClipPath[2], 10);

    switch (type) {
      case 'inset':
        return value >= 50;
      case 'circle':
        return value === 0;
      default:
    }
  }

  return false;
}

/**
 * Check `AREA` element is hidden
 * - validate if it is a child of `map`
 * - ensure `map` is referred by `img` using the `usemap` attribute
 * @param {VirtualNode} vNode
 * @param {Function} visibleFunction Function used to check if the image element is visible
 * @retruns {Boolean}
 */
export function areaHidden(vNode, visibleFunction) {
  /**
   * Note:
   * - Verified that `map` element cannot refer to `area` elements across different document trees
   * - Verified that `map` element does not get affected by altering `display` property
   */
  const mapEl = closest(vNode, 'map');
  if (!mapEl) {
    return true;
  }

  const mapElName = mapEl.attr('name');
  if (!mapElName) {
    return true;
  }

  /**
   * `map` element has to be in light DOM
   */
  const mapElRootNode = getRootNode(vNode.actualNode);
  if (!mapElRootNode || mapElRootNode.nodeType !== 9) {
    return true;
  }

  const refs = queryDom(
    // TODO: es-module-_tree
    axe._tree,
    `img[usemap="#${escapeSelector(mapElName)}"]`
  );
  if (!refs || !refs.length) {
    return true;
  }

  return refs.some(ref => !visibleFunction(ref));
}

/**
 * Determine if element inside `details` is hidden
 */
export function detailsHidden(vNode) {
  if (vNode.parent?.props.nodeName !== 'details') {
    return false;
  }

  // first summary element is never hidden (subsequent ones are though)
  if (vNode.props.nodeName === 'summary') {
    const firstSummary = vNode.parent.children.find(
      node => node.props.nodeName === 'summary'
    );

    if (firstSummary === vNode) {
      return false;
    }
  }

  return !vNode.parent.hasAttr('open');
}

export function selectButtonHidden(vNode) {
  const select = getButtonSelect(vNode);
  return !!select && !isBaseSelect(select);
}

export function selectButtonInert(vNode) {
  const select = getButtonSelect(vNode);
  return (
    !!select &&
    vNode.parent === select &&
    isBaseSelect(select) &&
    select.children.find(node => node.props.nodeName === 'button') === vNode
  );
}

function getButtonSelect(vNode) {
  return vNode.props.nodeName === 'button' && vNode.actualNode && vNode.parent
    ? closest(vNode.parent, 'select')
    : null;
}

function isBaseSelect(select) {
  return select.getComputedStylePropertyValue('appearance') === 'base-select';
}

function isTopLevelRoot({ props, actualNode }) {
  if (!['html', 'body'].includes(props.nodeName)) {
    return false;
  }

  const view = actualNode?.ownerDocument.defaultView;
  return !view || view === view.top;
}
