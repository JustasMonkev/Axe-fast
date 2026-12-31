import getSelector from './get-selector';
import respondable, { isUnreachableFrame } from './respondable';
import log from '../log';

/**
 * Sends a command to an instance of axe in the specified frame
 * @param  {Element}  node       The frame element to send the message to
 * @param  {Object}   parameters Parameters to pass to the frame
 * @param  {Function} callback   Function to call when results from the frame has returned
 */
export default function sendCommandToFrame(node, parameters, resolve, reject) {
  const win = node.contentWindow;
  const pingWaitTime = parameters.options?.pingWaitTime ?? 500;
  if (!win) {
    log('Frame does not have a content window', node);
    resolve(null);
    return;
  }

  // Skip ping
  if (pingWaitTime === 0) {
    callAxeStart(node, parameters, resolve, reject);
    return;
  }

  let settled = false;
  const onNoResponse = () => {
    settled = true;
    if (!parameters.debug) {
      resolve(null);
    } else {
      reject(err('No response from frame', node));
    }
  };

  // give the frame .5s to respond to 'axe.ping', else log failed response
  let timeout = setTimeout(() => {
    // This double timeout is important for allowing iframes to respond
    // DO NOT REMOVE
    timeout = setTimeout(onNoResponse, 0);
  }, pingWaitTime);
  let responded = false;
  let skipped = false;

  const skipWait = () => {
    if (responded || settled) {
      return;
    }
    clearTimeout(timeout);
    timeout = setTimeout(() => {
      skipped = true;
      onNoResponse();
    }, 0);
  };

  // send 'axe.ping' to the frame
  const onResponse = () => {
    if (skipped) {
      return;
    }
    responded = true;
    clearTimeout(timeout);
    callAxeStart(node, parameters, resolve, reject);
  };
  const onUnanswered = canCheckForNoReply(node, win) ? skipWait : undefined;
  const posted = respondable(
    win,
    'axe.ping',
    null,
    undefined,
    onResponse,
    onUnanswered
  );

  if (posted === false || isUnreachableFrame(node)) {
    skipWait();
  }
}

function canCheckForNoReply(node, win) {
  try {
    return node.contentDocument && !('axe' in win);
  } catch {
    return false;
  }
}

function callAxeStart(node, parameters, resolve, reject) {
  // Give axe 60s (or user-supplied value) to respond to 'axe.start'
  const frameWaitTime = parameters.options?.frameWaitTime ?? 60000;
  const win = node.contentWindow;
  const timeout = setTimeout(function collectResultFramesTimeout() {
    reject(err('Axe in frame timed out', node));
  }, frameWaitTime);

  // send 'axe.start' and send the callback if it responded
  respondable(win, 'axe.start', parameters, undefined, data => {
    clearTimeout(timeout);
    if (data instanceof Error === false) {
      resolve(data);
    } else {
      reject(data);
    }
  });
}

function err(message, node) {
  let selector;
  // TODO: es-modules_tree
  if (axe._tree) {
    selector = getSelector(node);
  }
  return new Error(message + ': ' + (selector || node));
}
