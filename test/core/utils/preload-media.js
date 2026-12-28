describe('axe.utils.preloadMedia', () => {
  const html = axe.testUtils.html;
  const fixtureSetup = axe.testUtils.fixtureSetup;

  it('returns empty array when there are no media nodes to be preloaded', async () => {
    axe._tree = axe.utils.getFlattenedTree(document);

    const result = await axe.utils.preloadMedia({ treeRoot: axe._tree[0] });
    assert.equal(result.length, 0);
  });

  it('returns empty array when <audio> has no source', async () => {
    fixtureSetup('<audio autoplay="true" controls></audio>');

    const result = await axe.utils.preloadMedia({ treeRoot: axe._tree[0] });
    assert.equal(result.length, 0);
  });

  it('returns empty array when <video> has no source', async () => {
    fixtureSetup('<video id="target" autoplay="true"><source src=""/></video>');
    const result = await axe.utils.preloadMedia({ treeRoot: axe._tree[0] });
    assert.equal(result.length, 0);
  });

  it('returns empty array when media node does not preload', async () => {
    fixtureSetup(html`
      <video id="target" autoplay="true" preload="none">
        <source src="/test/assets/video.mp4" type="video/mp4" />
      </video>
    `);
    const result = await axe.utils.preloadMedia({ treeRoot: axe._tree[0] });
    assert.equal(result.length, 0);
  });

  it('returns empty array when media node is muted', async () => {
    fixtureSetup(html`
      <video id="target" autoplay="true" muted>
        <source src="/test/assets/video.mp4" type="video/mp4" />
      </video>
    `);
    const result = await axe.utils.preloadMedia({ treeRoot: axe._tree[0] });
    assert.equal(result.length, 0);
  });

  it('returns empty array when media node is paused', async () => {
    fixtureSetup(html`
      <video id="target" autoplay="true" paused>
        <source src="/test/assets/video.mp4" type="video/mp4" />
      </video>
    `);
    const result = await axe.utils.preloadMedia({ treeRoot: axe._tree[0] });
    assert.equal(result.length, 0);
  });

  it('returns media node (audio) after their metadata has been preloaded', async () => {
    fixtureSetup(
      '<audio src="/test/assets/moon-speech.mp3" autoplay="true" controls></audio>'
    );

    const result = await axe.utils.preloadMedia({ treeRoot: axe._tree[0] });
    assert.equal(result.length, 1);
    assert.isTrue(result[0].readyState > 0);
    assert.equal(Math.round(result[0].duration), 27);
  });

  it('returns media nodes (audio, video) after their metadata has been preloaded', async () => {
    fixtureSetup(html`
      <audio src="/test/assets/moon-speech.mp3" autoplay="true"></audio>
      <video autoplay="true">
        <source src="/test/assets/video.mp4" type="video/mp4" />
        <source src="/test/assets/video.webm" type="video/webm" />
      </video>
    `);

    const result = await axe.utils.preloadMedia({ treeRoot: axe._tree[0] });
    assert.equal(result.length, 2);
    assert.isTrue(result[0].readyState > 0);
    assert.equal(Math.round(result[0].duration), 27);

    assert.isTrue(result[1].readyState > 0);
    assert.equal(Math.round(result[1].duration), 14);
  });

  describe('with media that fails to load', function () {
    this.timeout(15000);

    const missing = '/test/assets/missing.mp3';
    const speech = '/test/assets/moon-speech.mp3';
    const media = () => Array.from(document.querySelectorAll('audio'));

    function outcome(waitTime = 10000, recoveryTime = 700) {
      return Promise.race([
        axe.utils
          .preloadMedia({ treeRoot: axe._tree[0] }, [], recoveryTime)
          .then(
            () => 'loaded',
            error => error.message
          ),
        new Promise(resolve => setTimeout(resolve, waitTime, 'waiting'))
      ]);
    }

    function once(elm, type) {
      return new Promise(resolve => {
        elm.addEventListener(type, resolve, { once: true, capture: true });
      });
    }

    it('rejects when the media fails while waiting', async () => {
      fixtureSetup(`<audio autoplay src="${missing}"></audio>`);
      assert.equal(await outcome(), 'Media failed to load.');
    });

    it('rejects when the media failed before', async () => {
      fixtureSetup(`<audio autoplay src="${missing}"></audio>`);
      await once(media()[0], 'error');
      assert.equal(await outcome(), 'Media failed to load.');
    });

    it('rejects when all <source> elements fail', async () => {
      fixtureSetup(html`
        <audio autoplay>
          <source src="${missing}?1" />
          <source src="${missing}?2" />
        </audio>
      `);
      assert.equal(await outcome(), 'Media failed to load.');
    });

    it('rejects when all <source> elements failed before', async () => {
      fixtureSetup(`<audio autoplay><source src="${missing}" /></audio>`);
      await once(media()[0], 'error');
      assert.equal(await outcome(), 'Media failed to load.');
    });

    it('resolves when a later <source> loads', async () => {
      fixtureSetup(html`
        <audio autoplay>
          <source src="${missing}" />
          <source src="${speech}" />
        </audio>
      `);
      assert.equal(await outcome(), 'loaded');
    });

    function repairAfter(elm, delay, onRepair) {
      elm.addEventListener(
        'error',
        () =>
          setTimeout(() => {
            onRepair?.();
            elm.src = speech;
          }, delay),
        { once: true }
      );
    }

    it('resolves when the page replaces the media after the error', async () => {
      fixtureSetup(`<audio autoplay src="${missing}"></audio>`);
      repairAfter(media()[0], 300);
      assert.equal(await outcome(), 'loaded');
    });

    it('resolves when the page replaces the media within the default delay', async () => {
      fixtureSetup(`<audio autoplay src="${missing}"></audio>`);
      repairAfter(media()[0], 500);
      const { media: loaded } = await axe.utils.preload({
        preload: { assets: ['media'] }
      });
      assert.deepEqual(loaded, media());
    });

    it('rejects before a late replacement that nothing announces', async () => {
      fixtureSetup(`<audio autoplay src="${missing}"></audio>`);
      let isRepaired = false;
      repairAfter(media()[0], 1500, () => {
        isRepaired = true;
      });
      assert.equal(await outcome(), 'Media failed to load.');
      assert.isFalse(isRepaired);
    });

    it('waits for a late replacement by an onerror property', async () => {
      fixtureSetup(`<audio autoplay src="${missing}"></audio>`);
      const [audio] = media();
      audio.onerror = () => {
        audio.onerror = null;
        setTimeout(() => {
          audio.src = speech;
        }, 1500);
      };
      assert.equal(await outcome(), 'loaded');
    });

    it('rejects before a late replacement by a handler removed before the run', async () => {
      fixtureSetup(`<audio autoplay src="${missing}"></audio>`);
      const [audio] = media();
      let isRepaired = false;
      audio.onerror = () => {
        audio.onerror = null;
        setTimeout(() => {
          isRepaired = true;
          audio.src = speech;
        }, 1500);
      };
      await once(audio, 'error');
      await new Promise(resolve => setTimeout(resolve));
      assert.isNull(audio.onerror);
      assert.equal(await outcome(), 'Media failed to load.');
      assert.isFalse(isRepaired);
    });

    it('waits when the media has an onerror attribute', async () => {
      fixtureSetup(`<audio autoplay src="${missing}" onerror="1"></audio>`);
      assert.equal(await outcome(1200), 'waiting');
    });

    it('waits when a <source> has an onerror attribute', async () => {
      fixtureSetup(html`
        <audio autoplay><source src="${missing}" onerror="1" /></audio>
      `);
      assert.equal(await outcome(1200), 'waiting');
    });

    it('waits when the page has started a new load that fails too', async () => {
      fixtureSetup(`<audio autoplay src="${missing}"></audio>`);
      const [audio] = media();
      await once(audio, 'error');
      const result = outcome(1700);
      setTimeout(() => {
        audio.src = `${missing}?again`;
      }, 200);
      assert.equal(await result, 'waiting');
    });

    it('waits when the page has added a <source>', async () => {
      fixtureSetup(`<audio autoplay><source src="${missing}" /></audio>`);
      const [audio] = media();
      await once(audio, 'error');
      const result = outcome(1700);
      setTimeout(() => {
        const source = document.createElement('source');
        source.src = `${missing}?again`;
        audio.append(source);
      }, 200);
      assert.equal(await result, 'waiting');
    });

    describe('listeners', () => {
      function countListeners(elm) {
        const active = new Set();
        const { addEventListener, removeEventListener } = elm;
        const key = (type, listener, capture) =>
          [type, listener, !!capture].join();
        elm.addEventListener = (...args) => {
          active.add(key(...args));
          addEventListener.apply(elm, args);
        };
        elm.removeEventListener = (...args) => {
          active.delete(key(...args));
          removeEventListener.apply(elm, args);
        };
        return active;
      }

      it('are removed after media loads', async () => {
        fixtureSetup(`<audio autoplay src="${speech}"></audio>`);
        const active = countListeners(media()[0]);
        const result = outcome();
        assert.equal(active.size, 3);
        assert.equal(await result, 'loaded');
        assert.equal(active.size, 0);
      });

      it('are removed after media fails', async () => {
        fixtureSetup(`<audio autoplay src="${missing}"></audio>`);
        const active = countListeners(media()[0]);
        assert.equal(await outcome(), 'Media failed to load.');
        assert.equal(active.size, 0);
      });

      it('are removed after the preload timeout', async () => {
        fixtureSetup(`<audio autoplay src="${missing}"></audio>`);
        const active = countListeners(media()[0]);
        const result = axe.utils
          .preload({ preload: { assets: ['media'], timeout: 50 } })
          .catch(error => error.message);
        assert.equal(active.size, 3);
        assert.match(await result, /timed out/);
        assert.equal(active.size, 0);
      });
    });

    it('rejects after the other media have loaded', async () => {
      fixtureSetup(html`
        <audio autoplay src="${missing}"></audio>
        <audio autoplay controls src="${speech}"></audio>
      `);
      assert.equal(await outcome(), 'Media failed to load.');
      assert.isAbove(media()[1].readyState, 0);
    });

    it('waits when other media are still loading', async () => {
      fixtureSetup(html`
        <audio autoplay src="${missing}"></audio>
        <audio autoplay controls src="${missing}?loading"></audio>
      `);
      Object.defineProperties(media()[1], {
        error: { value: null },
        networkState: { value: HTMLMediaElement.NETWORK_LOADING }
      });
      assert.equal(await outcome(1200), 'waiting');
    });

    it('waits when other media can play to their end', async () => {
      fixtureSetup(html`
        <audio autoplay src="${missing}"></audio>
        <audio autoplay src="${speech}"></audio>
      `);
      assert.equal(await outcome(1200), 'waiting');
    });
  });
});
