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

  it('rejects when no media node has a source that loads', async () => {
    fixtureSetup(html`
      <audio src="/test/assets/missing.mp3" autoplay="true"></audio>
      <video autoplay="true">
        <source src="/test/assets/missing.mp4" type="video/mp4" />
        <source src="/test/assets/missing.webm" type="video/webm" />
      </video>
    `);

    let error;
    try {
      await axe.utils.preloadMedia({ treeRoot: axe._tree[0] });
    } catch (e) {
      error = e;
    }
    assert.include(error?.message, 'No media has a source that loads');
  });

  it('keeps waiting when only some media nodes have a source that loads', async () => {
    fixtureSetup(html`
      <audio src="/test/assets/moon-speech.mp3" autoplay="true"></audio>
      <audio src="/test/assets/missing.mp3" autoplay="true"></audio>
    `);

    const result = await Promise.race([
      axe.utils.preloadMedia({ treeRoot: axe._tree[0] }),
      new Promise(resolve => setTimeout(resolve, 500, 'waiting'))
    ]);
    assert.equal(result, 'waiting');
  });

  it('leaves no listeners on media nodes once it settles', async () => {
    fixtureSetup(html`
      <audio id="ready" src="/test/assets/moon-speech.mp3" autoplay></audio>
    `);
    const signals = [];
    const audio = document.querySelector('#ready');
    const addEventListener = audio.addEventListener;
    audio.addEventListener = function (type, listener, options) {
      signals.push(options?.signal);
      return addEventListener.call(this, type, listener, options);
    };

    await axe.utils.preloadMedia({ treeRoot: axe._tree[0] });
    assert.lengthOf(signals, 2);
    assert.isTrue(signals.every(signal => signal?.aborted));
  });
});
