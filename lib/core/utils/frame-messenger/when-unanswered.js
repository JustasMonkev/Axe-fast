import { v4 as createUuid } from '../uuid';
import { getReplyHandler } from './channel-store';
import { createMessageId } from './message-id';
import { stringifyMessage } from './message-parser';

const maxWaitTime = 5000;

export function whenUnanswered(win, { channelId }, callback) {
  const marker = stringifyMessage({
    channelId: createUuid(),
    messageId: createMessageId()
  });
  const stop = () => {
    clearTimeout(timeout);
    window.removeEventListener('message', onPageMessage, true);
    try {
      win.removeEventListener('message', onFrameMessage, true);
    } catch {
      return;
    }
  };
  const onFrameMessage = ({ data }) => {
    if (typeof data === 'string' && data.includes(channelId)) {
      setTimeout(() => {
        if (getReplyHandler(channelId)) {
          window.postMessage(marker, '*');
        } else {
          stop();
        }
      }, 0);
    }
  };
  const onPageMessage = event => {
    if (event.data === marker) {
      event.stopImmediatePropagation();
      stop();
      callback();
    }
  };
  const timeout = setTimeout(stop, maxWaitTime);

  try {
    window.addEventListener('message', onPageMessage, true);
    win.addEventListener('message', onFrameMessage, true);
  } catch {
    stop();
  }
}
