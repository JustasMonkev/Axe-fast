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
});
