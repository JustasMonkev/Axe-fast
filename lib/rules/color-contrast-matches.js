import { getAccessibleRefs, getRole, getRoleType } from '../commons/aria';
import {
  findUpVirtual,
  visuallyOverlaps,
  getRootNode,
  isFocusable,
  isInert,
  isNativelyFocusable,
  getOverflowHiddenAncestors,
  queryDom
} from '../commons/dom';
import { getClipRect } from '../commons/dom/get-scroll-region';
import getTextNodeRects from '../commons/dom/get-text-node-rects';
import getOwnVisibleText from '../commons/color/get-own-visible-text';
import { removeUnicode, isIconLigature } from '../commons/text';
import { rectsOverlap } from '../commons/math';
import getBounds from '../commons/math/get-bounds';
import { isDisabled, isFormAssociated } from '../commons/forms';
import { isDisabledForDescription } from '../commons/forms/is-disabled';
import { getNodeFromTree, memoizeDuringRun } from '../core/utils';
import { callNative } from '../core/utils/native-props';

const formElements = ['input', 'select', 'textarea'];
const displaysIgnoringContentVisibility =
  /^(inline|contents|(inline-)?table.*|ruby.*)$/;
const isContrastCandidate = memoizeDuringRun(isContrastCandidateUncached);
const isTextOnScreen = memoizeDuringRun(isTextOnScreenUncached);
const showsOwnText = memoizeDuringRun(showsOwnTextUncached);

function colorContrastMatches(node, virtualNode) {
  if (formElements.includes(virtualNode.props.nodeName)) {
    return isContrastCandidate(virtualNode);
  }

  if (!virtualNode.actualNode && !isContrastCandidate(virtualNode)) {
    return false;
  }

  return (
    hasFilledText(virtualNode) &&
    showsOwnText(virtualNode) &&
    isContrastCandidate(virtualNode) &&
    hasRealTextChildren(virtualNode) &&
    isTextOnScreen(virtualNode)
  );
}

function hasFilledText(virtualNode) {
  return (virtualNode._hasFilledText ??=
    virtualNode.children.some(isFilledText));
}

function isFilledText({ props }) {
  return props.nodeType === 3 && /\S/.test(props.nodeValue);
}

export default colorContrastMatches;

function isContrastCandidateUncached(virtualNode) {
  const node = virtualNode.actualNode;
  const { nodeName, type: inputType } = virtualNode.props;

  // Don't test options, color contrast doesn't work well on these
  if (nodeName === 'option') {
    return false;
  }
  // Don't test empty select elements
  if (nodeName === 'select' && !node.options.length) {
    return false;
  }

  // some input types don't have text, so the rule shouldn't be applied
  const nonTextInput = [
    'hidden',
    'range',
    'color',
    'checkbox',
    'radio',
    'image'
  ];
  if (nodeName === 'input' && nonTextInput.includes(inputType)) {
    return false;
  }

  if (isDisabled(virtualNode) || isInert(virtualNode)) {
    return false;
  }

  // form elements that don't have direct child text nodes need to check that
  // the text indent has not been changed and moved the text away from the
  // control
  if (formElements.includes(nodeName)) {
    const style = window.getComputedStyle(node);
    const textIndent = parseInt(style.getPropertyValue('text-indent'), 10);

    if (textIndent) {
      // since we can't get the actual bounding rect of the text node, we'll
      // use the current nodes bounding rect and adjust by the text-indent to
      // see if it still overlaps the node
      let rect = callNative(node, 'getBoundingClientRect');
      rect = {
        top: rect.top,
        bottom: rect.bottom,
        left: rect.left + textIndent,
        right: rect.right + textIndent
      };

      if (!visuallyOverlaps(rect, node)) {
        return false;
      }
    }
    return true;
  }
  let labelsEnabledControl = false;
  const nodeParentLabel = findUpVirtual(virtualNode, 'label');
  if (nodeName === 'label' || nodeParentLabel) {
    const labelNode = nodeParentLabel || node;
    const labelVirtual = nodeParentLabel
      ? getNodeFromTree(nodeParentLabel)
      : virtualNode;

    // explicit label of disabled control
    if (labelNode.htmlFor) {
      const doc = getRootNode(labelNode);
      const explicitControl = doc.getElementById(labelNode.htmlFor);
      const explicitControlVirtual =
        explicitControl && getNodeFromTree(explicitControl);

      if (explicitControlVirtual && isDisabled(explicitControlVirtual)) {
        return false;
      }
    }

    // implicit label of disabled control
    const implicitControl = queryDom(
      labelVirtual,
      '*',
      isImplicitLabelControl
    )[0];

    if (implicitControl && isDisabled(implicitControl)) {
      return false;
    }

    if (labelNode.control) {
      const control = getNodeFromTree(labelNode.control);
      labelsEnabledControl = !control || !isDisabled(control);
    }
  }

  const ariaLabelledbyControls = getAriaLabelledbyControls(virtualNode);
  if (
    ariaLabelledbyControls.length > 0 &&
    areAllLabelledControlsDisabled(ariaLabelledbyControls)
  ) {
    return false;
  }

  const describedControls = getDescribedControls(virtualNode);
  return !(
    describedControls.length > 0 &&
    !labelsEnabledControl &&
    !ariaLabelledbyControls.length &&
    areAllDisabled(describedControls) &&
    !isInEnabledWidget(virtualNode)
  );
}

const excludedImplicitInputTypes = [
  'hidden',
  'image',
  'button',
  'submit',
  'reset'
];

function isImplicitLabelControl(vNode) {
  const { nodeName, type } = vNode.props;
  if (nodeName === 'input') {
    return !excludedImplicitInputTypes.includes(type);
  }
  return (
    nodeName === 'select' || nodeName === 'textarea' || isFormAssociated(vNode)
  );
}

const getAriaLabelledbyControls = memoizeDuringRun(
  function getAriaLabelledbyControlsMemoized(virtualNode) {
    if (!virtualNode) {
      return [];
    }

    return addControlsReferencing(
      virtualNode,
      ['aria-labelledby'],
      getAriaLabelledbyControls(virtualNode.parent)
    );
  }
);

const getDescribedControls = memoizeDuringRun(
  function getDescribedControlsMemoized(virtualNode) {
    if (!virtualNode) {
      return [];
    }

    const controls = addControlsReferencing(
      virtualNode,
      ['aria-describedby', 'aria-errormessage'],
      getDescribedControls(virtualNode.parent)
    );
    const isEnabledControl =
      controls.length > 0 &&
      isFocusable(virtualNode) &&
      !isDisabled(virtualNode);
    return isEnabledControl && areAllDisabled(controls) ? [] : controls;
  }
);

function addControlsReferencing(virtualNode, attrs, ancestorControls) {
  const controls = [];
  for (const attr of attrs) {
    for (const ref of getAccessibleRefs(virtualNode, { attr })) {
      const control = getNodeFromTree(ref);
      if (!control) {
        continue;
      }
      if (
        attr !== 'aria-labelledby' &&
        control.attr(attr) &&
        getRootNode(ref).getElementById(virtualNode.props.id) !==
          virtualNode.actualNode
      ) {
        continue;
      }
      controls.push(control);
    }
  }
  return controls.length ? controls.concat(ancestorControls) : ancestorControls;
}

const areAllLabelledControlsDisabled = memoizeDuringRun(
  function areAllLabelledControlsDisabledMemoized(controls) {
    return controls.every(isDisabled);
  }
);

const areAllDisabled = memoizeDuringRun(
  function areAllDisabledMemoized(controls) {
    return controls.every(isDisabledForDescription);
  }
);

const isInEnabledWidget = memoizeDuringRun(
  function isInEnabledWidgetMemoized(virtualNode) {
    return (
      !!virtualNode &&
      (isEnabledWidget(virtualNode) || isInEnabledWidget(virtualNode.parent))
    );
  }
);

function isEnabledWidget(virtualNode) {
  if (isDisabled(virtualNode)) {
    return false;
  }

  const role = getRole(virtualNode);
  return (
    (getRoleType(role) === 'widget' && role !== 'gridcell') ||
    (isNativelyFocusable(virtualNode) &&
      virtualNode.props.nodeName !== 'details') ||
    virtualNode.actualNode?.isContentEditable === true
  );
}

function isTextOnScreenUncached(virtualNode) {
  if (!parseFloat(virtualNode.getComputedStylePropertyValue('font-size'))) {
    return false;
  }

  const textVNode = virtualNode.children.findLast(isFilledText);
  const rects = textVNode ? getTextNodeRects(textVNode.actualNode) : [];
  const nodeRect = getBounds(virtualNode);
  const clippingAncestors = getOverflowHiddenAncestors(virtualNode);
  return rects.some(rect => {
    //check to see if the rectangle impinges
    const overlaps =
      rectsTouch(rect, nodeRect) ||
      visuallyOverlaps(rect, virtualNode.actualNode);

    if (!clippingAncestors.length) {
      return overlaps;
    }

    const withinOverflow = clippingAncestors.some(overflowNode => {
      return rectsOverlap(rect, getClipRect(virtualNode, overflowNode));
    });

    return overlaps && withinOverflow;
  });
}

function rectsTouch(rectA, rectB) {
  return (
    rectA.left <= rectB.right &&
    rectA.top <= rectB.bottom &&
    rectA.right >= rectB.left &&
    rectA.bottom >= rectB.top
  );
}

const removeUnicodeOptions = {
  emoji: true,
  nonBmp: false,
  punctuations: true
};

function showsOwnTextUncached(virtualNode) {
  const visibleText = getOwnVisibleText(virtualNode);
  return (
    visibleText !== '' &&
    (/[a-z]/i.test(visibleText) ||
      removeUnicode(visibleText, removeUnicodeOptions) !== '') &&
    !hidesOwnText(virtualNode)
  );
}

function hasRealTextChildren(virtualNode) {
  return virtualNode.children.some(
    vChild => vChild.props.nodeName === '#text' && !isIconLigature(vChild)
  );
}

function hidesOwnText(virtualNode) {
  if (
    virtualNode.props.nodeName === 'details' &&
    !virtualNode.hasAttr('open')
  ) {
    return !isDetailsContentForcedOpen(virtualNode.actualNode);
  }
  return (
    virtualNode.getComputedStylePropertyValue('content-visibility') ===
      'hidden' &&
    !displaysIgnoringContentVisibility.test(
      virtualNode.getComputedStylePropertyValue('display')
    )
  );
}

function isDetailsContentForcedOpen(node) {
  if (!window.CSS?.supports?.('selector(::details-content)')) {
    return false;
  }
  const style = window.getComputedStyle(node, '::details-content');
  return (
    style.getPropertyValue('content-visibility') !== 'hidden' ||
    displaysIgnoringContentVisibility.test(style.getPropertyValue('display'))
  );
}
