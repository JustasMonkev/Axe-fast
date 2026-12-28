import { findUpVirtual } from '../../commons/dom';
import getTextContent from '../../commons/dom/get-text-content';
import { getNodeName, getRelative } from '../../core/utils/native-props';

function normalizeFontWeight(weight) {
  switch (weight) {
    case 'lighter':
      return 100;
    case 'normal':
      return 400;
    case 'bold':
      return 700;
    case 'bolder':
      return 900;
  }
  weight = parseInt(weight);
  return !isNaN(weight) ? weight : 400;
}

function getTextContainer(elm) {
  let nextNode = elm;
  const outerText = getTextContent(elm).trim();
  let innerText = outerText;

  while (innerText === outerText && nextNode !== undefined) {
    let i = -1;
    elm = nextNode;
    if (elm.children.length === 0) {
      return elm;
    }

    do {
      // find the first non-empty child
      i++;
      innerText = getTextContent(elm.children[i]).trim();
    } while (innerText === '' && i + 1 < elm.children.length);
    nextNode = elm.children[i];
  }

  return elm;
}

function getStyleValues(node) {
  const style = window.getComputedStyle(getTextContainer(node));
  return {
    fontWeight: normalizeFontWeight(style.getPropertyValue('font-weight')),
    fontSize: parseInt(style.getPropertyValue('font-size')),
    isItalic: style.getPropertyValue('font-style') === 'italic'
  };
}

function isHeaderStyle(styleA, styleB, margins) {
  return margins.reduce((out, margin) => {
    return (
      out ||
      ((!margin.size || styleA.fontSize / margin.size > styleB.fontSize) &&
        (!margin.weight ||
          styleA.fontWeight - margin.weight > styleB.fontWeight) &&
        (!margin.italic || (styleA.isItalic && !styleB.isItalic)))
    );
  }, false);
}

function getSiblingParagraph(node, direction) {
  let sibling = getRelative(node, direction);
  while (sibling && getNodeName(sibling).toUpperCase() !== 'P') {
    sibling = getRelative(sibling, direction);
  }
  return sibling;
}

function pAsHeadingEvaluate(node, options, virtualNode) {
  options = options || {};
  const margins = options.margins || [];

  const nextSibling = getSiblingParagraph(node, 'nextElementSibling');
  const prevSibling = getSiblingParagraph(node, 'previousElementSibling');

  const currStyle = getStyleValues(node);
  const nextStyle = nextSibling ? getStyleValues(nextSibling) : null;
  const prevStyle = prevSibling ? getStyleValues(prevSibling) : null;

  const optionsPassLength = options.passLength;
  const optionsFailLength = options.failLength;

  const headingLength = getTextContent(node).trim().length;
  const paragraphLength =
    nextSibling && getTextContent(nextSibling).trim().length;

  if (headingLength > paragraphLength * optionsPassLength) {
    return true;
  }

  if (!nextStyle || !isHeaderStyle(currStyle, nextStyle, margins)) {
    return true;
  }

  const blockquote = findUpVirtual(virtualNode, 'blockquote');
  if (blockquote && blockquote.nodeName.toUpperCase() === 'BLOCKQUOTE') {
    return undefined;
  }

  if (prevStyle && !isHeaderStyle(currStyle, prevStyle, margins)) {
    return undefined;
  }

  if (headingLength > paragraphLength * optionsFailLength) {
    return undefined;
  }
  return false;
}

export default pAsHeadingEvaluate;
