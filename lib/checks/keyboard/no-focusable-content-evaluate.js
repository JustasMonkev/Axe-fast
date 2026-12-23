import isFocusable from '../../commons/dom/is-focusable';
import getResolvedRefs from '../../commons/dom/get-resolved-refs';
import { getExplicitRole, getRoleType } from '../../commons/aria';
import { parseTabindex } from '../../core/utils';

const controlTypes = ['composite', 'widget'];

export default function noFocusableContentEvaluate(node, options, virtualNode) {
  if (!virtualNode.children) {
    return undefined;
  }

  try {
    const focusableDescendants = getFocusableDescendants(
      virtualNode,
      getActions(virtualNode)
    );

    if (!focusableDescendants.length) {
      return true;
    }

    const notHiddenElements = focusableDescendants.filter(
      usesUnreliableHidingStrategy
    );

    if (notHiddenElements.length > 0) {
      this.data({ messageKey: 'notHidden' });
      this.relatedNodes(notHiddenElements);
    } else {
      this.relatedNodes(focusableDescendants);
    }

    return false;
  } catch {
    return undefined;
  }
}

function getActions(vNode) {
  if (!vNode.actualNode || getExplicitRole(vNode) === 'text') {
    return [];
  }
  return getResolvedRefs(vNode, 'aria-actions').filter(action =>
    controlTypes.includes(getRoleType(action))
  );
}

function getFocusableDescendants(vNode, actions) {
  if (!vNode.children) {
    if (vNode.props.nodeType === 1) {
      throw new Error('Cannot determine children');
    }

    return [];
  }

  const retVal = [];
  vNode.children.forEach(child => {
    if (actions.includes(child)) {
      return;
    }
    if (
      isFocusable(child) &&
      (getRoleType(child) === 'widget' || !usesUnreliableHidingStrategy(child))
    ) {
      retVal.push(child);
    } else {
      retVal.push(...getFocusableDescendants(child, actions));
    }
  });
  return retVal;
}

function usesUnreliableHidingStrategy(vNode) {
  const tabIndex = parseTabindex(vNode.attr('tabindex'));
  return tabIndex !== null && tabIndex < 0;
}
