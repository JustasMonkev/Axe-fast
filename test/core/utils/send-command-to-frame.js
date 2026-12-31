describe('axe.utils.sendCommandToFrame', () => {
  const fixture = document.getElementById('fixture');
  let params;
  const captureError = axe.testUtils.captureError;

  beforeEach(() => {
    params = { command: 'rules' };
  });

  afterEach(() => {
    fixture.innerHTML = '';
    axe._tree = undefined;
    axe._selectorData = undefined;
  });

  const assertNotCalled = () => {
    assert.ok(false, 'should not be called');
  };

  it('should return results from frames', done => {
    const frame = document.createElement('iframe');
    frame.addEventListener('load', () => {
      axe.utils.sendCommandToFrame(
        frame,
        params,
        captureError(res => {
          assert.lengthOf(res, 1);
          assert.equal(res[0].id, 'html');
          done();
        }, done),
        () => {
          done(new Error('sendCommandToFrame should not error'));
        }
      );
    });

    frame.id = 'level0';
    frame.src = '../mock/frames/test.html';
    fixture.appendChild(frame);
  });

  it('adjusts skips ping with options.pingWaitTime=0', done => {
    const frame = document.createElement('iframe');
    params = {
      command: 'rules',
      options: { pingWaitTime: 0 }
    };

    frame.addEventListener('load', () => {
      const topics = [];
      frame.contentWindow.addEventListener('message', event => {
        try {
          topics.push(JSON.parse(event.data).topic);
        } catch {
          /* ignore */
        }
      });
      axe.utils.sendCommandToFrame(
        frame,
        params,
        captureError(() => {
          try {
            assert.deepEqual(topics, ['axe.start']);
            done();
          } catch (e) {
            done(e);
          }
        }, done),
        () => {
          done(new Error('sendCommandToFrame should not error'));
        }
      );
    });

    frame.id = 'level0';
    frame.src = '../mock/frames/test.html';
    fixture.appendChild(frame);
  });

  it('should timeout if there is no response from frame', done => {
    params.options = { pingWaitTime: 10 };

    const frame = document.createElement('iframe');
    frame.addEventListener('load', () => {
      axe._tree = axe.utils.getFlattenedTree(document.documentElement);
      axe.utils.sendCommandToFrame(
        frame,
        params,
        result => {
          assert.equal(result, null);
          done();
        },
        assertNotCalled
      );
    });

    frame.id = 'level0';
    frame.src = '../mock/frames/zombie-frame.html';
    fixture.appendChild(frame);
  });

  describe('when no message is posted', () => {
    const { respondable } = axe.utils;
    const pingWaitTime = 60000;
    let frame;

    function setPost(post) {
      respondable.updateMessenger({ open: () => {}, post });
    }

    function send(options, debug) {
      return new Promise((resolve, reject) => {
        const parameters = { ...params, options, debug };
        axe.utils.sendCommandToFrame(frame, parameters, resolve, reject);
      });
    }

    beforeEach(() => {
      frame = document.createElement('iframe');
      fixture.appendChild(frame);
    });

    afterEach(() => {
      axe._thisWillBeDeletedDoNotUse.utils.setDefaultFrameMessenger(
        respondable
      );
    });

    it('does not wait for the ping if there are no allowed origins', async () => {
      const { allowedOrigins } = axe._audit;
      axe._audit.allowedOrigins = [];
      try {
        assert.isNull(await send({ pingWaitTime }));
      } finally {
        axe._audit.allowedOrigins = allowedOrigins;
      }
    });

    it('does not wait for the ping if post returns false', async () => {
      setPost(() => false);
      assert.isNull(await send({ pingWaitTime }));
    });

    it('settles after sendCommandToFrame has returned', done => {
      let returned = false;
      setPost(() => false);
      axe.utils.sendCommandToFrame(
        frame,
        { ...params, options: { pingWaitTime } },
        captureError(() => {
          assert.isTrue(returned);
          done();
        }, done),
        done
      );
      returned = true;
    });

    it('rejects with the error of the timeout if debug is set', async () => {
      const getError = options =>
        send(options, true).then(assertNotCalled, error => error.message);
      setPost(() => {});
      const expected = await getError({ pingWaitTime: 1 });
      setPost(() => false);
      const actual = await getError({ pingWaitTime });
      assert.include(actual, 'No response from frame');
      assert.equal(actual, expected);
    });

    for (const [name, value] of [
      ['undefined', undefined],
      ['null', null],
      ['0', 0],
      ['true', true],
      ['a promise', Promise.resolve(false)]
    ]) {
      it(`waits for the ping if post returns ${name}`, async () => {
        const start = performance.now();
        setPost(() => value);
        assert.isNull(await send({ pingWaitTime: 100 }));
        assert.isAtLeast(performance.now() - start, 90);
      });
    }

    it('uses a reply that came before post returned false', async () => {
      const topics = [];
      setPost((win, { topic }, replyHandler) => {
        topics.push(topic);
        if (topic === 'axe.ping') {
          replyHandler();
        } else {
          setTimeout(() => replyHandler(['result']), 50);
        }
        return false;
      });
      assert.deepEqual(await send({ pingWaitTime }), ['result']);
      assert.deepEqual(topics, ['axe.ping', 'axe.start']);
    });

    it('ignores a reply that comes after the frame is skipped', async () => {
      const replyHandlers = [];
      setPost((win, data, replyHandler) => {
        replyHandlers.push(replyHandler);
        return false;
      });
      assert.isNull(await send({ pingWaitTime }));
      replyHandlers[0]();
      assert.lengthOf(replyHandlers, 1);
    });

    it('ignores a ping reply after the ping timeout', async () => {
      const replies = [];
      setPost((win, data, reply) => replies.push(reply));
      assert.isNull(await send({ pingWaitTime: 1 }));
      replies[0]();
      assert.lengthOf(replies, 1);
    });

    it('keeps waiting for a sibling after a timed-out frame replies', async () => {
      const other = document.createElement('iframe');
      fixture.appendChild(other);
      axe.setup();
      let lateReply;
      let siblingPing;
      const siblingStarts = [];
      setPost((win, { topic }, reply) => {
        if (win === frame.contentWindow && topic === 'axe.ping') {
          reply();
        } else if (win === frame.contentWindow && topic === 'axe.start') {
          lateReply = reply;
        } else if (win === other.contentWindow && topic === 'axe.ping') {
          siblingPing = reply;
        } else if (win === other.contentWindow && topic === 'axe.start') {
          siblingStarts.push(reply);
        }
      });

      const complete = sinon.spy();
      const error = await new Promise((resolve, reject) => {
        axe.utils.collectResultsFromFrames(
          {
            frames: [{ node: frame }, { node: other }],
            onUntestedFrame(node, err) {
              resolve(err);
              return true;
            }
          },
          { pingWaitTime, frameWaitTime: 1 },
          'rules',
          null,
          complete,
          reject
        );
      });
      assert.include(error.message, 'Axe in frame timed out');
      lateReply([]);
      assert.isFalse(complete.called);
      siblingPing();
      assert.lengthOf(siblingStarts, 1);
      assert.isFalse(complete.called);
      siblingStarts[0]([{ id: 'sibling', nodes: [] }]);
      assert.isTrue(complete.calledOnce);
      assert.deepEqual(complete.firstCall.args[0], [
        { id: 'sibling', nodes: [] }
      ]);
    });

    it('waits for the results of the other frames', done => {
      const other = document.createElement('iframe');
      fixture.appendChild(other);
      const events = [];
      setPost((win, { topic }, replyHandler) => {
        if (win === frame.contentWindow) {
          return false;
        }
        setTimeout(() => {
          events.push(topic);
          replyHandler(topic === 'axe.start' ? [] : undefined);
        }, 50);
      });
      axe.utils.collectResultsFromFrames(
        {
          frames: [{ node: frame }, { node: other }],
          onUntestedFrame: node => events.push(node)
        },
        { pingWaitTime },
        'rules',
        null,
        captureError(() => {
          assert.deepEqual(events, [frame, 'axe.ping', 'axe.start']);
          done();
        }, done),
        done
      );
    });
  });

  describe('when the browser drops the ping', () => {
    const pingWaitTime = 60000;
    const { origin, port, protocol } = window.location;
    const crossOrigin = `${protocol}//${
      window.location.hostname === 'localhost' ? '127.0.0.1' : 'localhost'
    }:${port}`;
    const path = '/test/mock/frames/zombie-frame.html';
    let allowedOrigins;

    function addFrame(attrs) {
      return new Promise(resolve => {
        const frame = document.createElement('iframe');
        frame.addEventListener('load', () => resolve(frame));
        Object.assign(frame, attrs);
        fixture.appendChild(frame);
      });
    }

    function send(frame, options = { pingWaitTime }, debug = false) {
      return new Promise((resolve, reject) => {
        const parameters = { ...params, options, debug };
        axe.utils.sendCommandToFrame(frame, parameters, resolve, reject);
      });
    }

    async function assertWaits(frame) {
      const start = performance.now();
      assert.isNull(await send(frame, { pingWaitTime: 100 }));
      assert.isAtLeast(performance.now() - start, 90);
    }

    before(function () {
      if (window.originAgentCluster !== true) {
        this.skip();
      }
    });

    beforeEach(() => {
      allowedOrigins = axe._audit.allowedOrigins;
    });

    afterEach(() => {
      axe._audit.allowedOrigins = allowedOrigins;
      axe._thisWillBeDeletedDoNotUse.utils.setDefaultFrameMessenger(
        axe.utils.respondable
      );
    });

    it('does not wait for a cross-origin frame', async () => {
      const frame = await addFrame({ src: crossOrigin + path });
      assert.isNull(await send(frame));
    });

    it('does not wait for a sandboxed cross-origin frame', async () => {
      const frame = await addFrame({
        sandbox: 'allow-scripts',
        src: crossOrigin + path
      });
      assert.isNull(await send(frame));
    });

    it('settles after sendCommandToFrame has returned', async () => {
      const frame = await addFrame({ src: crossOrigin + path });
      let settled = false;
      const result = send(frame).then(() => (settled = true));
      assert.isFalse(settled);
      await result;
    });

    it('waits if another origin is allowed', async () => {
      const frame = await addFrame({ src: crossOrigin + path });
      axe._audit.allowedOrigins = [origin, crossOrigin];
      await assertWaits(frame);
    });

    it('waits if all origins are allowed', async () => {
      const frame = await addFrame({ src: crossOrigin + path });
      axe._audit.allowedOrigins = ['*'];
      await assertWaits(frame);
    });

    it('rejects without waiting if debug is set', async () => {
      const frame = await addFrame({ src: crossOrigin + path });
      const error = await send(frame, { pingWaitTime }, true).then(
        assertNotCalled,
        e => e
      );
      assert.include(error.message, 'No response from frame');
    });

    it('waits if a custom messenger is used', async () => {
      const frame = await addFrame({ src: crossOrigin + path });
      axe.utils.respondable.updateMessenger({ open() {}, post() {} });
      await assertWaits(frame);
    });

    it('waits if the page may have set document.domain', async () => {
      const frame = await addFrame({ src: crossOrigin + path });
      const original = Object.getOwnPropertyDescriptor(
        window,
        'originAgentCluster'
      );
      Object.defineProperty(window, 'originAgentCluster', {
        configurable: true,
        value: false
      });
      try {
        await assertWaits(frame);
      } finally {
        delete window.originAgentCluster;
        if (original) {
          Object.defineProperty(window, 'originAgentCluster', original);
        }
      }
    });

    it('waits if an inaccessible frame has a src of our origin', async () => {
      const frame = await addFrame({
        sandbox: 'allow-scripts',
        src: origin + path
      });
      assert.isNull(frame.contentDocument);
      await assertWaits(frame);
    });

    it('waits if an inaccessible frame has no src', async () => {
      const frame = await addFrame({ sandbox: 'allow-scripts', srcdoc: 'a' });
      assert.isNull(frame.contentDocument);
      await assertWaits(frame);
    });

    it('tests a frame that moved from another origin to ours', async () => {
      const frame = await addFrame({ src: crossOrigin + path });
      await new Promise(resolve => {
        frame.addEventListener('load', resolve, { once: true });
        frame.contentWindow.location = `${origin}/test/mock/frames/test.html`;
      });
      assert.include(frame.src, crossOrigin);
      const results = await send(frame);
      assert.equal(results[0].id, 'html');
    });
  });

  describe('when a frame of the same origin has no axe', () => {
    const pingWaitTime = 60000;
    const zombie = '../mock/frames/zombie-frame.html';
    const withAxe = '../mock/frames/test.html';
    let stops;

    function addFrame(attrs) {
      return new Promise(resolve => {
        const frame = document.createElement('iframe');
        frame.addEventListener('load', () => resolve(frame));
        Object.assign(frame, attrs);
        fixture.appendChild(frame);
      });
    }

    function send(frame, options = { pingWaitTime }, debug = false) {
      return new Promise((resolve, reject) => {
        const parameters = { ...params, options, debug };
        axe.utils.sendCommandToFrame(frame, parameters, resolve, reject);
      });
    }

    async function assertWaits(frame) {
      const start = performance.now();
      assert.isNull(await send(frame, { pingWaitTime: 100 }));
      assert.isAtLeast(performance.now() - start, 90);
    }

    function listen(win, type, listener, options) {
      win.addEventListener(type, listener, options);
      stops.push(() => win.removeEventListener(type, listener, options));
    }

    function countListeners(win) {
      const { addEventListener, removeEventListener } = win;
      const listeners = new Set();
      win.addEventListener = function (type, listener, options) {
        listeners.add(listener);
        return addEventListener.call(this, type, listener, options);
      };
      win.removeEventListener = function (type, listener, options) {
        listeners.delete(listener);
        return removeEventListener.call(this, type, listener, options);
      };
      stops.push(() => {
        win.addEventListener = addEventListener;
        win.removeEventListener = removeEventListener;
      });
      return listeners;
    }

    beforeEach(() => {
      stops = [];
    });

    afterEach(() => {
      stops.forEach(stop => stop());
      axe._thisWillBeDeletedDoNotUse.utils.setDefaultFrameMessenger(
        axe.utils.respondable
      );
    });

    for (const [name, attrs] of [
      ['a page', { src: zombie }],
      ['srcdoc', { srcdoc: '<p>Hello</p>' }],
      ['about:blank', {}],
      [
        'a sandboxed page',
        { sandbox: 'allow-same-origin allow-scripts', src: zombie }
      ]
    ]) {
      it(`does not wait for ${name}`, async () => {
        assert.isNull(await send(await addFrame(attrs)));
      });
    }

    it('does not wait for a frame that is loading', async () => {
      const frame = document.createElement('iframe');
      frame.src = zombie;
      fixture.appendChild(frame);
      assert.isNull(await send(frame, { pingWaitTime: 1000 }));
    });

    it('rejects without waiting if debug is set', async () => {
      const frame = await addFrame({ src: zombie });
      const error = await send(frame, { pingWaitTime }, true).then(
        assertNotCalled,
        e => e
      );
      assert.include(error.message, 'No response from frame');
    });

    it('waits if a custom messenger is used', async () => {
      const frame = await addFrame({ src: zombie });
      axe.utils.respondable.updateMessenger({ open() {}, post() {} });
      await assertWaits(frame);
    });

    it('waits if the frame stops messages', async () => {
      const frame = await addFrame({ src: zombie });
      const stop = event => event.stopImmediatePropagation();
      frame.contentWindow.addEventListener('message', stop, true);
      await assertWaits(frame);
    });

    it('waits if the page stops messages', async () => {
      const frame = await addFrame({ src: zombie });
      const stop = event => event.stopImmediatePropagation();
      listen(window, 'message', stop, true);
      await assertWaits(frame);
    });

    it('waits if addEventListener of the frame throws', async () => {
      const frame = await addFrame({ src: zombie });
      frame.contentWindow.addEventListener = () => {
        throw new Error('No');
      };
      await assertWaits(frame);
    });

    it('settles if the frame is removed', async () => {
      const frame = await addFrame({ src: zombie });
      const waiting = send(frame, { pingWaitTime: 100 });
      frame.remove();
      assert.isNull(await waiting);
    });

    it('settles once if the frame is slow', async () => {
      const frame = await addFrame({ src: zombie });
      const resolve = sinon.spy();
      const parameters = { ...params, options: { pingWaitTime: 1 } };
      const { postMessage } = window;
      let forward;
      window.postMessage = (...args) => {
        forward = () => postMessage.apply(window, args);
      };
      stops.push(() => (window.postMessage = postMessage));
      axe.utils.sendCommandToFrame(frame, parameters, resolve, assertNotCalled);
      await new Promise(done => setTimeout(done, 100));
      assert.equal(resolve.callCount, 1);
      forward();
      await new Promise(done => setTimeout(done, 100));
      assert.equal(resolve.callCount, 1);
    });

    it('sends the frame only the ping and marks its own message', async () => {
      const frame = await addFrame({ src: zombie });
      const inPage = [];
      const inFrame = [];
      listen(window, 'message', event => inPage.push(JSON.parse(event.data)));
      listen(frame.contentWindow, 'message', event =>
        inFrame.push(JSON.parse(event.data).topic)
      );
      const logged = sinon.spy(axe, 'log');
      stops.push(() => logged.restore());
      await send(frame);
      assert.deepEqual(inFrame, ['axe.ping']);
      assert.isAtMost(inPage.length, 1);
      for (const { source } of inPage) {
        assert.equal(source, `axeAPI.${axe.version}`);
      }
      assert.isFalse(logged.called);
    });

    it('tests a frame even if reading contentDocument throws', async () => {
      const frame = await addFrame({ src: withAxe });
      Object.defineProperty(frame, 'contentDocument', {
        get() {
          throw new Error('blocked');
        }
      });
      const results = await send(frame, { pingWaitTime: 1000 });
      assert.equal(results[0].id, 'html');
    });

    it('waits for a ping replayed within the ping timeout', async () => {
      const frame = await addFrame({ src: withAxe });
      const win = frame.contentWindow;
      let replayed = false;
      win.postMessage(
        JSON.stringify({ topic: 'axe.ping', channelId: 'other' }),
        '*'
      );
      const post = sinon.spy(win, 'postMessage');
      const result = send(frame, { pingWaitTime: 1000 });
      post.restore();
      const [sent] = post.firstCall.args;
      assert.equal(JSON.parse(sent).topic, 'axe.ping');
      function interceptPing(event) {
        if (event.data !== sent) {
          return;
        }
        win.removeEventListener('message', interceptPing, true);
        event.stopImmediatePropagation();
        const ping = new MessageEvent('message', event);
        setTimeout(() => {
          win.dispatchEvent(ping);
          replayed = true;
        }, 150);
      }
      listen(win, 'message', interceptPing, true);
      win.axe._thisWillBeDeletedDoNotUse.utils.setDefaultFrameMessenger(
        win.axe.utils.respondable
      );
      const results = await result;
      assert.isTrue(replayed);
      assert.equal(results[0].id, 'html');
    });

    it('sends nothing more if the frame answers', async () => {
      const frame = await addFrame({ src: withAxe });
      const topics = [];
      listen(frame.contentWindow, 'message', event =>
        topics.push(JSON.parse(event.data).topic)
      );
      const sources = [];
      listen(window, 'message', event => sources.push(event.source));
      await send(frame);
      assert.deepEqual(topics, ['axe.ping', 'axe.start']);
      assert.isFalse(sources.includes(window));
    });

    it('is not misled by other messages to the frame', async () => {
      const frame = await addFrame({ src: withAxe });
      const win = frame.contentWindow;
      const ping = JSON.stringify({ topic: 'axe.ping', channelId: 'other' });
      for (let i = 0; i < 20; i++) {
        win.postMessage(i % 2 ? ping : { hello: 'world' }, '*');
      }
      const results = await send(frame);
      assert.equal(results[0].id, 'html');
    });

    it('tests a frame whose axe starts to listen after the page', async () => {
      const frame = await addFrame({ src: withAxe });
      const { respondable } = frame.contentWindow.axe.utils;
      const result = send(frame);
      frame.contentWindow.axe._thisWillBeDeletedDoNotUse.utils.setDefaultFrameMessenger(
        respondable
      );
      assert.equal((await result)[0].id, 'html');
    });

    for (const src of [zombie, withAxe]) {
      it(`leaves no listeners behind for ${src}`, async () => {
        const frame = await addFrame({ src });
        const inPage = countListeners(window);
        const inFrame = countListeners(frame.contentWindow);
        await send(frame);
        assert.equal(inPage.size, 0);
        assert.equal(inFrame.size, 0);
      });
    }

    it('tests a frame whose axe answers after a slow listener', async () => {
      const frame = await addFrame({ src: withAxe });
      const slow = () => {
        const end = performance.now() + 30;
        let now;
        do {
          now = performance.now();
        } while (now < end);
      };
      frame.contentWindow.addEventListener('message', slow, true);
      listen(window, 'message', slow, true);
      const results = await send(frame);
      assert.equal(results[0].id, 'html');
    });

    it('tests all frames with axe next to frames without it', async () => {
      const frames = await Promise.all(
        Array.from({ length: 12 }, (_, i) =>
          addFrame({ src: i % 2 ? withAxe : zombie })
        )
      );
      const results = await Promise.all(frames.map(frame => send(frame)));
      assert.deepEqual(
        results.map(result => result?.[0].id),
        frames.map((_, i) => (i % 2 ? 'html' : undefined))
      );
    });
  });
});
