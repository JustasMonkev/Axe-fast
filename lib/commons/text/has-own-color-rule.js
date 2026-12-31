import { cssParser, getRootNode, matchesSelector } from '../../core/utils';
import { getNativeProp } from '../../core/utils/native-props';
import getComposedParent from '../dom/get-composed-parent';

export default function hasOwnColorRule(node, firstLetter = false) {
  const root = getRootNode(node);
  const winners = new Map();
  const layers = { order: [], children: new Map() };
  try {
    for (const sheet of [
      ...root.styleSheets,
      ...(root.adoptedStyleSheets || [])
    ]) {
      if (!sheet.disabled) {
        collectRules(node, sheet, winners, firstLetter, layers);
      }
    }
    if (!firstLetter) {
      consider(winners, getNativeProp(node, 'style'), Infinity);
    }
    return [...winners.values()].some(hasIndependentColor);
  } catch (error) {
    if (error.name === 'SecurityError' || error.name === 'SyntaxError') {
      return !firstLetter;
    }
    throw error;
  }
}

function hasIndependentColor(declarations) {
  let winner;
  for (const declaration of declarations.values()) {
    if (declaration.value !== 'revert-layer' && wins(winner, declaration)) {
      winner = declaration;
    }
  }
  return (
    !!winner && !['inherit', 'unset', 'currentcolor'].includes(winner.value)
  );
}

function getLayer(parent, name) {
  const keys = name ? name.match(/(?:\\.|[^.\\])+/g) : [Symbol()];
  for (const key of keys) {
    const { children, order } = parent;
    if (!children.has(key)) {
      children.set(key, {
        order: [...order, children.size],
        children: new Map()
      });
    }
    parent = children.get(key);
  }
  return parent;
}

function wins(current, { important, specificity, order }) {
  if (!current || important !== current.important) {
    return !current || important;
  }
  if (!order || !current.order) {
    return !order;
  }
  for (let i = 0; i < Math.max(order.length, current.order.length); i++) {
    const next = order[i] ?? Infinity;
    const previous = current.order[i] ?? Infinity;
    if (next !== previous) {
      return important ? next < previous : next > previous;
    }
  }
  return specificity >= current.specificity;
}

function consider(winners, style, specificity, order) {
  for (const property of ['color', '-webkit-text-fill-color']) {
    const value = style.getPropertyValue(property);
    if (!value) {
      continue;
    }
    const important = style.getPropertyPriority(property) === 'important';
    if (!winners.has(property)) {
      winners.set(property, new Map());
    }
    const declarations = winners.get(property);
    const declaration = { value, important, specificity, order };
    if (wins(declarations.get(order), declaration)) {
      declarations.set(order, declaration);
    }
  }
}

function collectRules(
  node,
  sheet,
  winners,
  firstLetter,
  layer,
  parentSelector
) {
  const media = sheet.media?.mediaText;
  if (
    (media && !window.matchMedia(media).matches) ||
    (sheet.type === window.CSSRule.SUPPORTS_RULE &&
      !window.CSS.supports(sheet.conditionText))
  ) {
    return;
  }
  if (
    winners &&
    window.CSSContainerRule &&
    sheet instanceof window.CSSContainerRule &&
    !matchesContainer(node, sheet)
  ) {
    winners = null;
  }
  for (const rule of sheet.cssRules) {
    if (
      window.CSSLayerStatementRule &&
      rule instanceof window.CSSLayerStatementRule
    ) {
      for (const name of rule.nameList) {
        getLayer(layer, name);
      }
      continue;
    }
    let selector = rule.selectorText;
    if (selector && parentSelector) {
      const parent = `:is(${parentSelector})`;
      selector = selector.includes('&')
        ? selector.replaceAll('&', () => parent)
        : `${parent} ${selector}`;
    }
    if (
      winners &&
      selector &&
      (rule.style.color ||
        rule.style.getPropertyValue('-webkit-text-fill-color'))
    ) {
      const rank = matchingSpecificity(node, selector, firstLetter);
      if (rank !== null) {
        consider(winners, rule.style, rank, layer.order);
      }
    }
    const group = rule.styleSheet || rule;
    if ('cssRules' in group) {
      const layerName =
        window.CSSLayerBlockRule && rule instanceof window.CSSLayerBlockRule
          ? rule.name
          : rule.layerName;
      collectRules(
        node,
        group,
        winners,
        firstLetter,
        typeof layerName === 'string' ? getLayer(layer, layerName) : layer,
        selector || parentSelector
      );
    }
  }
}

function matchingSpecificity(node, selector, firstLetter) {
  if (firstLetter) {
    selector = selector
      .split(',')
      .filter(part => /::?first-letter$/.test(part.trim()))
      .map(part => part.trim().replace(/::?first-letter$/, '') || '*')
      .join(',');
  }
  if (!selector || !matchesSelector(node, selector)) {
    return null;
  }
  try {
    const parsed = cssParser.parse(selector);
    if (!parsed.selectors) {
      return selectorRank(parsed);
    }
    return Math.max(
      ...parsed.selectors
        .filter(part => matchesSelector(node, cssParser.render(part)))
        .map(selectorRank)
    );
  } catch {
    return 0;
  }
}

function selectorRank({ rule }) {
  let rank = 0;
  for (; rule; rule = rule.rule) {
    if (rule.id) {
      rank += 1e6;
    }
    const { tagName } = rule;
    if (tagName && tagName !== '*') {
      rank++;
    }
    rank += ((rule.classNames?.length || 0) + (rule.attrs?.length || 0)) * 1000;
    for (const pseudo of rule.pseudos || []) {
      if (pseudo.valueType === 'selector') {
        rank += Math.max(
          ...(pseudo.value.selectors || [pseudo.value]).map(selectorRank)
        );
      } else if (pseudo.name !== 'where') {
        rank += 1000;
      }
    }
  }
  return rank;
}

function matchesContainer(node, rule) {
  const condition =
    rule.containerQuery || rule.conditionText.replace(/^[^(]*/, '');
  const match = condition.match(
    /^\(\s*(?:(min|max)-)?(width|height|inline-size|block-size)\s*(:|>=?|<=?|=)\s*([\d.]+)(px|rem|em)?\s*\)$/
  );
  if (!match) {
    return true;
  }
  const [, bound, dimension, comparison, value, unit] = match;
  const name = rule.containerName || rule.conditionText.split('(')[0].trim();
  for (
    let parent = getComposedParent(node);
    parent;
    parent = getComposedParent(parent)
  ) {
    const style = window.getComputedStyle(parent);
    const vertical = style.writingMode !== 'horizontal-tb';
    const inline =
      dimension === 'inline-size' ||
      dimension === (vertical ? 'height' : 'width');
    if (
      (name && !style.containerName.split(/\s+/).includes(name)) ||
      !(
        style.containerType === 'size' ||
        (inline && style.containerType === 'inline-size')
      )
    ) {
      continue;
    }
    const size = parseFloat(inline ? style.inlineSize : style.blockSize);
    const factor =
      unit === 'em'
        ? parseFloat(style.fontSize)
        : unit === 'rem'
          ? parseFloat(
              window.getComputedStyle(document.documentElement).fontSize
            )
          : 1;
    const limit = Number(value) * factor;
    if (bound === 'min' || comparison === '>=') {
      return size >= limit;
    }
    if (bound === 'max' || comparison === '<=') {
      return size <= limit;
    }
    return comparison === '>'
      ? size > limit
      : comparison === '<'
        ? size < limit
        : size === limit;
  }
  return false;
}
