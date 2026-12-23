var fs = require('fs');
var path = require('path');
var assert = require('assert');
var glob = require('glob');
var axe = require(path.join(__dirname, '../axe'));

var localeFiles = glob.sync(path.join(__dirname, '../locales/*.json'));

describe('locales', () => {
  localeFiles.forEach(localeFile => {
    const localeName = path.basename(localeFile);
    it(`${localeName} should be valid`, () => {
      const localeData = fs.readFileSync(localeFile, 'utf-8');
      const locale = JSON.parse(localeData);
      function fn() {
        axe.configure({ locale: locale });
      }

      assert.doesNotThrow(fn);
    });

    it(`${localeName} should not say that frame-title-unique needs a title attribute`, () => {
      const { rules, checks } = JSON.parse(
        fs.readFileSync(localeFile, 'utf-8')
      );
      const texts = JSON.stringify([
        rules['frame-title-unique'],
        checks['unique-frame-title']
      ]);
      assert.doesNotMatch(texts, /title/i);
    });
  });
});
