import cssParser from './css-parser';
import memoize from './memoize';
import tokenList from './token-list';
import standards from '../../standards';

/**
 * matches implementation that operates on a VirtualNode and is allowed to cross shadow DOM boundaries, even for IDs.
 * Do not use this function to match an ID. Instead use commons.dom.getResolvedRefs to ensure IDs are scoped to the root element.
 *
 * @method matches
 * @memberof axe.utils
 * @deprecated use axe.commons.dom.matchesSelector
 * @param {VirtualNode} vNode VirtualNode to match
 * @param {String} selector CSS selector string
 * @param {VirtualNode} [anchorVNode] VirtualNode that anchors the matcher: ID selectors only match elements in the same shadow DOM as the anchor.
 * @return {Boolean}
 */
export default function matches(vNode, selector, anchorVNode) {
  const expressions = convertSelector(selector);
  return expressions.some(expression =>
    matchesExpression(vNode, expression, anchorVNode)
  );
}

/**
 * Convert a CSS selector to the Slick format expression
 *
 * @private
 * @deprecated
 * @param {String} selector CSS selector to convert
 * @returns {Object[]} Array of Slick format expressions
 */
export const convertSelector = memoize(
  function convertSelectorMemoized(selector) {
    let expressions = cssParser.parse(selector);
    expressions = expressions.selectors ? expressions.selectors : [expressions];
    return convertExpressions(expressions);
  }
);

/**
 * Determine if a virtual node matches a Slick format CSS expression.
 *
 * Note: this function is in the hot path, avoid memory allocation.
 *
 * @private
 * @deprecated
 * @method matchesExpression
 * @memberof axe.utils
 * @param {VirtualNode} vNode VirtualNode to match
 * @param {Object|Object[]} expressions CSS selector expression or array of expressions
 * @returns {Boolean}
 */
export function matchesExpression(vNode, expressions, anchorVNode) {
  expressions = Array.isArray(expressions) ? expressions : [expressions];

  // exit early if the key selector (right-most part) doesn't match
  let index = expressions.length - 1;
  if (!matchExpression(vNode, expressions[index], anchorVNode)) {
    return false;
  }
  if (index === 0) {
    return true;
  }

  // when trying to match a combination of descendant selector (' ') and direct
  // descendant selector ('>') and the direct descendant selector fails we need
  // to know the state of the last descendant selector that matched so we can start
  // from there to continue finding matches. we don't recreate this object as to
  // only allocate it once
  const lastDescendantMatch = { index, vNode };
  index--;
  vNode = vNode.parent;

  while (index >= 0 && index < expressions.length - 1 && vNode) {
    const expression = expressions[index];

    // css-parser attaches the combinator to next expression in left-to-right order
    // (e.g. 'main > div' the `>` combinator is attached to the `div` and not `main`)
    // but since we're traversing in right-to-left we need the combinator from the
    // next expression to know how the current expression relates to it
    const combinator = expressions[index + 1].combinator;
    const matched = matchExpression(vNode, expression, anchorVNode);

    if (matched) {
      if (combinator === ' ') {
        lastDescendantMatch.index = index;
        lastDescendantMatch.vNode = vNode;
      }

      index--;
      vNode = vNode.parent;
      continue;
    }

    if ([' ', '>'].includes(combinator) === false) {
      throw new Error(
        'axe.commons.dom.query does not support the combinator: ' + combinator
      );
    }

    if (combinator === ' ') {
      vNode = vNode.parent;
    } else {
      index = lastDescendantMatch.index;
      vNode = lastDescendantMatch.vNode.parent;
    }
  }

  // got to the end of the expressions so the node matches all parts
  return index < 0;
}

function matchExpression(vNode, expression, anchorVNode) {
  return (
    matchesTag(vNode, expression) &&
    matchesClasses(vNode, expression) &&
    matchesAttributes(vNode, expression) &&
    matchesId(vNode, expression, anchorVNode) &&
    matchesPseudos(vNode, expression, anchorVNode)
  );
}

function matchesTag(vNode, exp) {
  return (
    vNode.props.nodeType === 1 &&
    (exp.tag === '*' || vNode.props.nodeName === exp.tag)
  );
}

function matchesClasses(vNode, exp) {
  return !exp.classes || exp.classes.every(cl => vNode.hasClass(cl.value));
}

function matchesAttributes(vNode, exp) {
  return (
    !exp.attributes ||
    exp.attributes.every(att => {
      const nodeAtt = vNode.attr(att.key);
      return nodeAtt !== null && att.test(nodeAtt);
    })
  );
}

function matchesId(vNode, exp, anchorVNode) {
  return (
    !exp.id ||
    (vNode.props.id === exp.id &&
      // if we have an anchor node then we can anchor ID matches to the same shadow DOM
      (!anchorVNode || getSelectorRoot(vNode) === getSelectorRoot(anchorVNode)))
  );
}

export function getSelectorRoot({ actualNode, shadowId }) {
  if (typeof actualNode?.getRootNode === 'function') {
    return actualNode.getRootNode();
  }
  const getRootNode = actualNode && window.Node?.prototype.getRootNode;
  return getRootNode ? getRootNode.call(actualNode) : shadowId;
}

function matchesPseudos(target, exp, anchorVNode) {
  if (!exp.pseudos) {
    return true;
  }
  for (const { name, expressions } of exp.pseudos) {
    if (name !== 'not' && name !== 'is') {
      throw new Error(
        'the pseudo selector ' + name + ' has not yet been implemented'
      );
    }
    let matchesAny = false;
    for (let i = 0; !matchesAny && i < expressions.length; i++) {
      matchesAny = matchesExpression(target, expressions[i], anchorVNode);
    }
    if (matchesAny !== (name === 'is')) {
      return false;
    }
  }
  return true;
}

export const escapeRegExp = (() => {
  /*! Credit: XRegExp 0.6.1 (c) 2007-2008 Steven Levithan <http://stevenlevithan.com/regex/xregexp/> MIT License */
  const from = /(?=[\-\[\]{}()*+?.\\\^$|,#\s])/g;
  const to = '\\';
  return string => {
    return string.replace(from, to);
  };
})();

function getFallbackRole(value) {
  if (!/\s/.test(value)) {
    return;
  }
  return tokenList(value).find(role => {
    const roleDef = standards.ariaRoles[role];
    return roleDef && roleDef.type !== 'abstract';
  });
}

const reUnescape = /\\/g;
const caseInsensitiveAttributes = ['type', 'http-equiv'];

function getValueNormalizer(attributeKey, isSubstring, operand) {
  if (attributeKey === 'role') {
    if (isSubstring && operand !== operand.trim()) {
      return value => value.toLowerCase();
    }
    return value => value.trim().toLowerCase();
  }
  if (caseInsensitiveAttributes.includes(attributeKey)) {
    return value => value.toLowerCase();
  }
}

function convertAttributes(atts) {
  /*! Credit Mootools Copyright Mootools, MIT License */
  if (!atts) {
    return;
  }
  return atts.map(att => {
    const attributeKey = att.name.replace(reUnescape, '');
    let attributeValue = (att.value || '').replace(reUnescape, '');
    const isSubstring = /^[*$^]=$/.test(att.operator);
    const normalize =
      att.operator &&
      getValueNormalizer(attributeKey, isSubstring, attributeValue);
    if (normalize) {
      attributeValue = normalize(attributeValue);
    }
    let test, regexp;

    switch (att.operator) {
      case '^=':
        regexp = new RegExp('^' + escapeRegExp(attributeValue));
        break;
      case '$=':
        regexp = new RegExp(escapeRegExp(attributeValue) + '$');
        break;
      case '~=':
        regexp = new RegExp(
          '(^|\\s)' + escapeRegExp(attributeValue) + '(\\s|$)'
        );
        break;
      case '|=':
        regexp = new RegExp('^' + escapeRegExp(attributeValue) + '(-|$)');
        break;
      case '=':
        test = value => {
          return (
            attributeValue === value ||
            (attributeKey === 'role' &&
              attributeValue === getFallbackRole(value))
          );
        };
        break;
      case '*=':
        test = value => {
          return value && value.includes(attributeValue);
        };
        break;
      case '!=':
        test = value => {
          return attributeValue !== value;
        };
        break;
      // attribute existence
      default:
        test = value => {
          return value !== null;
        };
    }

    if (attributeValue === '' && isSubstring) {
      test = () => {
        return false;
      };
    }

    if (!test) {
      test = value => {
        return value && regexp.test(value);
      };
    }
    return {
      key: attributeKey,
      value: attributeValue,
      type: typeof att.value === 'undefined' ? 'attrExist' : 'attrValue',
      test: normalize ? value => test(normalize(value)) : test
    };
  });
}

function convertClasses(classes) {
  if (!classes) {
    return;
  }
  return classes.map(className => {
    className = className.replace(reUnescape, '');

    return {
      value: className,
      regexp: new RegExp('(^|\\s)' + escapeRegExp(className) + '(\\s|$)')
    };
  });
}

function convertPseudos(pseudos) {
  if (!pseudos) {
    return;
  }
  return pseudos.map(p => {
    let expressions;

    if (['is', 'not'].includes(p.name)) {
      expressions = p.value;
      expressions = expressions.selectors
        ? expressions.selectors
        : [expressions];
      expressions = convertExpressions(expressions);
    }
    return {
      name: p.name,
      expressions: expressions,
      value: p.value
    };
  });
}

/**
 * convert the css-selector-parser format into the Slick format
 * @private
 * @param Array {Object} expressions
 * @return Array {Object}
 *
 */
function convertExpressions(expressions) {
  return expressions.map(exp => {
    const newExp = [];
    let rule = exp.rule;
    while (rule) {
      /* eslint no-restricted-syntax: 0 */
      // `.tagName` is a property coming from the `CSSSelectorParser` library
      newExp.push({
        tag: rule.tagName ? rule.tagName.toLowerCase() : '*',
        combinator: rule.nestingOperator ? rule.nestingOperator : ' ',
        id: rule.id,
        attributes: convertAttributes(rule.attrs),
        classes: convertClasses(rule.classNames),
        pseudos: convertPseudos(rule.pseudos)
      });
      rule = rule.rule;
    }
    return newExp;
  });
}
