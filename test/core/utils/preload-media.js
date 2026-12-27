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

  describe('with media that fails to load', () => {
    const missing = '/test/assets/missing.mp3';
    const speech = '/test/assets/moon-speech.mp3';
    const media = () => Array.from(document.querySelectorAll('audio'));

    function outcome(waitTime = 3000) {
      return Promise.race([
        axe.utils.preloadMedia({ treeRoot: axe._tree[0] }).then(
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

    it('resolves when the page replaces the media after the error', async () => {
      fixtureSetup(`<audio autoplay src="${missing}"></audio>`);
      const [audio] = media();
      audio.onerror = () => {
        setTimeout(() => {
          audio.src = speech;
        }, 300);
      };
      assert.equal(await outcome(), 'loaded');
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
      assert.equal(await outcome(2000), 'waiting');
    });

    it('waits when other media can play to their end', async () => {
      fixtureSetup(html`
        <audio autoplay src="${missing}"></audio>
        <audio autoplay src="${speech}"></audio>
      `);
      assert.equal(await outcome(2000), 'waiting');
    });
  });
});
