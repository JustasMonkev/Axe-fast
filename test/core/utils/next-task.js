describe('axe.run without waiting for timers', () => {
  const fixture = document.querySelector('#fixture');
  const { captureError } = axe.testUtils;
  const ruleIds = ['image-alt', 'button-name', 'link-name', 'document-title'];
  const runOnly = `{ runOnly: ${JSON.stringify(ruleIds)}, iframes: false }`;

  async function loadAxe(beforeLoad = '') {
    const frame = document.createElement('iframe');
    frame.srcdoc = `<!doctype html><html lang="en"><title>Frame</title>
      <main><h1>Frame</h1><img><button></button><a href="#">Link</a></main>
      <script>${beforeLoad}</script><script src="/axe.js"></script></html>`;
    await new Promise(resolve => {
      frame.addEventListener('load', resolve);
      fixture.appendChild(frame);
    });
    return frame.contentWindow;
  }

  function getIds({ passes, violations }) {
    return [...passes, ...violations].map(({ id }) => id).sort();
  }

  const heldTimers = `
    window.timers = new Map();
    window.setTimeout = fn => {
      timers.set(timers.size + 1, fn);
      return timers.size;
    };
    window.clearTimeout = id => timers.set(id, null);
  `;
  const countedChannels = `
    window.openedPorts = 0;
    window.closedPorts = 0;
    const { close } = MessagePort.prototype;
    MessagePort.prototype.close = function () {
      closedPorts++;
      close.call(this);
    };
    window.MessageChannel = class extends MessageChannel {
      constructor() {
        super();
        openedPorts++;
      }
    };
  `;

  afterEach(() => {
    fixture.innerHTML = '';
  });

  it('finishes when no timer fires, and clears its timers', async () => {
    const win = await loadAxe(heldTimers);
    const results = await win.eval(`axe.run(${runOnly})`);

    assert.deepEqual(getIds(results), [...ruleIds].sort());
    assert.isAtLeast(win.timers.size, ruleIds.length);
    assert.isTrue([...win.timers.values()].every(fn => fn === null));
  });

  it('closes every channel it opens', async () => {
    const win = await loadAxe(countedChannels);
    for (let i = 0; i < 3; i++) {
      await win.eval(`axe.run(${runOnly})`);
    }

    assert.equal(win.openedPorts, 3);
    assert.equal(win.closedPorts, 3);
  });

  it('uses the MessageChannel from when axe was loaded', async () => {
    const win = await loadAxe(heldTimers);
    win.MessageChannel = function () {
      throw new Error('should not be used');
    };
    const results = await win.eval(`axe.run(${runOnly})`);

    assert.lengthOf(getIds(results), ruleIds.length);
  });

  it('lets a message of the page through before the callback', async () => {
    const win = await loadAxe();
    const order = await win.eval(`new Promise(resolve => {
      const order = [];
      const { port1, port2 } = new MessageChannel();
      port1.onmessage = () => {
        order.push('page');
        port1.close();
      };
      axe._audit.rules.find(({ id }) => id === 'image-alt').matches = () => {
        port2.postMessage(null);
        return true;
      };
      axe.run(${runOnly}, () => {
        order.push('callback');
        resolve(order);
      });
      order.push('sync');
    })`);

    assert.deepEqual([...order], ['sync', 'page', 'callback']);
  });

  const replacements = {
    'is missing': 'window.MessageChannel = undefined;',
    throws: 'window.MessageChannel = class { constructor() { throw 1; } };',
    'cannot post': `window.MessageChannel = class {
      port1 = {};
      port2 = { postMessage() { throw new Error('no'); } };
    };`,
    'never delivers': `window.MessageChannel = class {
      port1 = {};
      port2 = { postMessage() {} };
    };`,
    'delivers at once': `window.MessageChannel = class {
      constructor() {
        this.port1 = { close() {} };
        this.port2 = {
          postMessage: data => this.port1.onmessage({ data })
        };
      }
    };`
  };
  for (const [name, script] of Object.entries(replacements)) {
    it(`finishes when MessageChannel ${name}`, async () => {
      const win = await loadAxe(script);
      for (let i = 0; i < 2; i++) {
        const results = await win.eval(`axe.run(${runOnly})`);
        assert.deepEqual(getIds(results), [...ruleIds].sort());
      }
    });
  }

  describe('rule.run', () => {
    const { Rule } = axe._thisWillBeDeletedDoNotUse.base;
    const makeRule = id => new Rule({ id, selector: 'no-match' });

    it('resolves later, once per rule and in order', done => {
      axe._tree = axe.utils.getFlattenedTree(fixture);
      const order = [];
      const ids = ['one', 'two', 'three'];
      const onResult = captureError(({ id }) => {
        order.push(id);
        if (id === 'three') {
          setTimeout(
            captureError(() => {
              assert.deepEqual(order, ['sync', ...ids]);
              done();
            }, done),
            20
          );
        }
      }, done);
      ids.forEach(id =>
        makeRule(id).run({ include: [axe._tree[0]] }, {}, onResult, done)
      );
      order.push('sync');
    });

    it('reports an error of the callback and resolves the next rule', done => {
      axe._tree = axe.utils.getFlattenedTree(fixture);
      const context = { include: [axe._tree[0]] };
      const { onerror } = window;
      const errors = [];
      window.onerror = message => {
        errors.push(message);
        return true;
      };
      makeRule('one').run(
        context,
        {},
        () => {
          throw new Error('callback failed');
        },
        done
      );
      makeRule('two').run(
        context,
        {},
        () => {
          window.onerror = onerror;
          try {
            assert.lengthOf(errors, 1);
            assert.include(errors[0], 'callback failed');
            done();
          } catch (e) {
            done(e);
          }
        },
        done
      );
    });
  });
});
