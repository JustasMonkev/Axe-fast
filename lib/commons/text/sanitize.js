/**
 * Removes carriage returns, newline characters, tabs, non-breaking spaces, and trailing spaces from string
 * @method sanitize
 * @memberof axe.commons.text
 * @instance
 * @param  {String} str String to be cleaned
 * @return {String} Sanitized string
 */
function sanitize(str) {
  if (!str) {
    return '';
  }

  const trimmed = str.trim();
  if (!/\s\s|\u00A0/.test(trimmed)) {
    return trimmed;
  }

  return trimmed
    .replace(/\r\n/g, '\n')
    .replace(/\u00A0/g, ' ')
    .replace(/[\s]{2,}/g, ' ');
}

export default sanitize;
