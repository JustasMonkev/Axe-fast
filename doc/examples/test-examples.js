const {
  copyFileSync,
  existsSync,
  readdirSync,
  rmSync,
  statSync
} = require('fs');
const { join } = require('path');
const execa = require('execa');
const exampleDirs = readdirSync(__dirname)
  .map(dir => join(__dirname, dir))
  .filter(dir => statSync(dir).isDirectory())
  .filter(dir => {
    const usesKarma = existsSync(join(dir, 'karma.conf.js'));
    if (usesKarma) {
      console.log(`skipped ${dir}: Karma does not run on Bun`);
    }
    return !usesKarma;
  });

const config = { stdio: 'inherit', shell: true };

// run bun install in parallel
async function install(dir) {
  await execa('bun install', { cwd: dir, ...config });

  // the examples install axe-core: test them against our build instead.
  // remove each file first, because bun can link it to its shared cache
  for (const file of ['axe.js', 'axe.min.js']) {
    const target = join(dir, 'node_modules/axe-core', file);
    rmSync(target);
    copyFileSync(join(__dirname, '../..', file), target);
  }
}

// run tests synchronously so we can see which one threw an error
function test(dir) {
  return execa('bun run test', { cwd: dir, ...config });
}

Promise.all(exampleDirs.map(install))
  .then(async () => {
    for (const dir of exampleDirs) {
      await test(dir);
    }

    // Return successful exit
    process.exit();
  })
  .catch(err => {
    console.error(err);
    process.exit(1);
  });
