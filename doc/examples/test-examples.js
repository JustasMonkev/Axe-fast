const {
  existsSync,
  readdirSync,
  rmSync,
  statSync,
  symlinkSync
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

async function install(dir) {
  await execa('bun install', { cwd: dir, ...config });

  // override the package version of axe-core with the local version.
  // this allows the examples to stay examples while allowing us to
  // test them against our changes
  const target = join(dir, 'node_modules/axe-core');
  rmSync(target, { recursive: true, force: true });
  symlinkSync(join(__dirname, '../..'), target, 'junction');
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
