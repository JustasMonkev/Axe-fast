import { getRelative } from '../core/utils/native-props';
import hasContentVirtual, {
  hasChildTextNodes
} from '../commons/dom/has-content-virtual';
import isComboboxPopup from '../commons/aria/is-combobox-popup';
import queryDom from '../commons/dom/query-dom';
import getModalDialog from '../commons/dom/get-modal-dialog';
import { getScroll } from '../core/utils';

export default function scrollableRegionFocusableMatches(node, virtualNode) {
  if (node && !virtualNode.children.length) {
    return false;
  }

  return (
    // The element scrolls
    getScroll(node && virtualNode, 13) !== undefined &&
    getRelative(node, 'clientWidth') > 1 &&
    getRelative(node, 'clientHeight') > 1 &&
    // It's not a combobox popup, which commonly has keyboard focus added
    isComboboxPopup(virtualNode) === false &&
    !(virtualNode.props.nodeName === 'html' && getModalDialog()) &&
    // And there's something actually worth scrolling to
    isNonEmptyElementOutsideViewableRect(virtualNode)
  );
}

function isNonEmptyElementOutsideViewableRect(vNode) {
  const boundingRect = vNode.boundingClientRect;

  return queryDom(vNode, '*').some(elm => {
    // (elm, noRecursion, ignoreAria)
    if (!hasContentVirtual(elm, true, true)) {
      return false;
    }

    let rects = [];
    if (hasChildTextNodes(elm)) {
      rects.push(...getContentRects(elm));
    } else {
      rects = [elm.boundingClientRect];
    }

    return rects.some(rect => {
      return (
        rect.left < boundingRect.left ||
        rect.right > boundingRect.right ||
        rect.top < boundingRect.top ||
        rect.bottom > boundingRect.bottom
      );
    });
  });
}

function getContentRects(vNode) {
  const range = document.createRange();
  range.selectNodeContents(vNode.actualNode);
  return Array.from(range.getClientRects());
}
