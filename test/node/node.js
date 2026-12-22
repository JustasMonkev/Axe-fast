// runs axe on a full page in jsdom, without mocha

const axe = require('../../');
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');

const { window } = new JSDOM(
  fs.readFileSync(
    path.join(__dirname, '../integration/full/all-rules/all-rules.html'),
    'utf8'
  )
);

axe.run(
  window.document.documentElement,
  {
    preload: false,
    rules: { 'color-contrast': { enabled: false } }
  },
  (axeError, results) => {
    assert.equal(axeError, null);
    assert.notEqual(results.violations.length, 0);
    console.log('axe ran successfully');
  }
);
