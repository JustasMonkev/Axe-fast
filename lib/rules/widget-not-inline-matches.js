import { getRoleType } from '../commons/aria';
import { isFocusable, isInTabOrder, isInTextBlock } from '../commons/dom';
import svgNamespaceMatches from './svg-namespace-matches';
import { memoize } from '../core/utils';

export default function widgetNotInline(node, vNode) {
  return (
    isWidgetType(vNode) &&
    isNotAreaElement(vNode) &&
    !svgNamespaceMatches(node, vNode) &&
    isFocusable(vNode) &&
    // Skip nested widgets with tabindex=-1
    (isInTabOrder(vNode) || !hasWidgetAncestorInTabOrder(vNode)) &&
    !isInTextBlock(node, { noLengthCompare: true, includeInlineBlock: true })
  );
}

function isWidgetType(vNode) {
  return getRoleType(vNode) === 'widget';
}

function isNotAreaElement(vNode) {
  return vNode.props.nodeName !== 'area';
}

const hasWidgetAncestorInTabOrder = memoize(
  function hasWidgetAncestorInTabOrderMemoized(vNode) {
    if (!vNode?.parent) {
      return false;
    }
    if (isWidgetType(vNode.parent) && isInTabOrder(vNode.parent)) {
      return true;
    }
    return hasWidgetAncestorInTabOrder(vNode.parent);
  },
  { primitive: true }
);
