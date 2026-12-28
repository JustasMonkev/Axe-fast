import querySelectorAllFilter from './query-selector-all-filter';

/**
 * Given a rootNode
 * -> get all HTMLMediaElement's and ensure their metadata is loaded
 *
 * @method preloadMedia
 * @memberof axe.utils
 * @property {Object} options.treeRoot (optional) the DOM tree to be inspected
 */
// TODO: es-modules_tree
function preloadMedia(
  { treeRoot = axe._tree[0] },
  onSettled = [],
  recoveryTime = 3500
) {
  const mediaVirtualNodes = querySelectorAllFilter(
    treeRoot,
    /**
     * Only concern ourselves with media that autoplays as the no-autoplay-audio rule
     * is the only rule that uses this information
     */
    'video[autoplay], audio[autoplay]',
    ({ actualNode }) => {
      /**
       * Ignore media that won't load no matter how long we wait (i.e. preload=none).
       *
       * Although the spec says that the autoplay attribute can override the preload
       * attribute, it depends on the browser settings (if autoplay is allowed) and
       * operating system (e.g. Android does not preload autoplay media even when
       * autoplay is allowed).
       *
       * We can identify preload=none media that won't load if the networkState is
       * idle and the readyState is 0. If the browser is currently loading the media
       * (networkState) or if the media is already loaded (readyState) that means the
       * preload attribute was ignored.
       *
       * @see https://github.com/dequelabs/axe-core/issues/4665
       * @see https://html.spec.whatwg.org/multipage/media.html#attr-media-preload
       */
      if (
        actualNode.preload === 'none' &&
        actualNode.readyState === 0 &&
        actualNode.networkState !== actualNode.NETWORK_LOADING
      ) {
        return false;
      }

      /**
       * Ignore media nodes which are `paused` or `muted` as the no-autoplay-audio
       * rule matcher ignores them
       */
      if (
        actualNode.hasAttribute('paused') ||
        actualNode.hasAttribute('muted')
      ) {
        return false;
      }

      /**
       * This is to safe-gaurd against empty `src` values which can get resolved `window.location`, thus never preloading as the URL is not a media asset
       */
      if (actualNode.hasAttribute('src')) {
        return !!actualNode.getAttribute('src');
      }

      /**
       * The `src` on <source> element is essential for `audio` and `video` elements
       */
      const sourceWithSrc = Array.from(
        actualNode.getElementsByTagName('source')
      ).filter(source => !!source.getAttribute('src'));
      if (sourceWithSrc.length <= 0) {
        return false;
      }

      return true;
    }
  );

  return waitForMedia(
    mediaVirtualNodes.map(({ actualNode }) => actualNode),
    onSettled,
    recoveryTime
  );
}

export default preloadMedia;

/**
 * Ensures the metadata of all media elements is loaded
 * @param {HTMLMediaElement[]} elms
 * @param {Function[]} onSettled receives a function that ends the wait
 * @param {Number} recoveryTime milliseconds to wait after the last error
 * @returns {Promise}
 */
function waitForMedia(elms, onSettled, recoveryTime) {
  /**
   * See - https://developer.mozilla.org/en-US/docs/Web/API/HTMLMediaElement/readyState
   */
  const pending = elms.filter(elm => !(elm.readyState > 0));
  if (!pending.length) {
    return Promise.resolve(elms);
  }

  return new Promise((resolve, reject) => {
    const knownSources = elms.flatMap(getSources);
    let isRepairing = elms.some(hasErrorHandler);
    let timer;

    const stop = () => {
      clearTimeout(timer);
      elms.forEach(elm => {
        elm.removeEventListener('loadedmetadata', onMediaReady);
        elm.removeEventListener('error', onError, true);
        elm.removeEventListener('emptied', onEmptied);
      });
    };
    const check = () => {
      const hasNewSource = elms
        .flatMap(getSources)
        .some(source => !knownSources.includes(source));
      if (!isRepairing && !hasNewSource && canGiveUp(elms)) {
        stop();
        reject(new Error('Media failed to load.'));
      }
    };
    const checkLater = () => {
      clearTimeout(timer);
      timer = setTimeout(check, recoveryTime);
    };

    /**
     * Given media is not ready, wire up listener for `loadedmetadata`
     * See - https://developer.mozilla.org/en-US/docs/Web/API/HTMLMediaElement/loadedmetadata_event
     */
    function onMediaReady({ currentTarget }) {
      const index = pending.indexOf(currentTarget);
      if (index !== -1) {
        pending.splice(index, 1);
      }
      if (!pending.length) {
        stop();
        resolve(elms);
        return;
      }
      checkLater();
    }

    function onError({ currentTarget }) {
      isRepairing ||= hasErrorHandler(currentTarget);
      checkLater();
    }

    function onEmptied() {
      isRepairing = true;
    }

    elms.forEach(elm => {
      elm.addEventListener('loadedmetadata', onMediaReady);
      elm.addEventListener('error', onError, true);
      elm.addEventListener('emptied', onEmptied);
    });
    onSettled.push(stop);
    checkLater();
  });
}

function canGiveUp(elms) {
  return (
    elms.some(isBroken) && elms.every(elm => isBroken(elm) || isFinal(elm))
  );
}

function isBroken(elm) {
  return (
    elm.readyState === 0 &&
    (!!elm.error || elm.networkState === elm.NETWORK_NO_SOURCE)
  );
}

function hasErrorHandler(elm) {
  return [elm, ...getSources(elm)].some(
    node => !!node.onerror || node.hasAttribute('onerror')
  );
}

function isFinal(elm) {
  return (
    elm.readyState > 0 &&
    (elm.hasAttribute('controls') || elm.hasAttribute('loop'))
  );
}

function getSources(elm) {
  return [...elm.getElementsByTagName('source')];
}
