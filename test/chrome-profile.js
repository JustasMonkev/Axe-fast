const fs = require('fs');
const os = require('os');
const path = require('path');

let root;

module.exports.chromeProfileArgument = () => {
  if (!root) {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'axe-chrome-'));
    process.once('exit', () =>
      fs.rmSync(root, { recursive: true, force: true, maxRetries: 5 })
    );
  }
  return `--user-data-dir=${fs.mkdtempSync(path.join(root, 'profile-'))}`;
};
