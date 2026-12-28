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
});
