import { CssSelectorParser } from 'css-selector-parser';
import doT from '@deque/dot';
import emojiRegexText from 'emoji-regex';
import memoize from './memoize';
import Color from 'colorjs.io';
import ArrayFrom from './array-from';

// prevent striping newline characters from strings (e.g. failure
// summaries). value must be synced with build/configure.mjs
doT.templateSettings.strip = false;

/**
 * Namespace `axe.imports` which holds required external dependencies
 *
 * @namespace imports
 * @memberof axe
 */
export {
  CssSelectorParser,
  doT,
  emojiRegexText,
  memoize,
  Color as Colorjs,
  ArrayFrom
};
