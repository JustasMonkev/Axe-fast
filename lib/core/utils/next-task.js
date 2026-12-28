const tasks = new Map();
let channel;
let lastId = 0;

export default function nextTask(fn) {
  const id = ++lastId;
  const task = { fn };
  tasks.set(id, task);
  try {
    channel ??= openChannel();
    channel.port2.postMessage(id);
  } catch {
    channel = undefined;
  }
  task.timer = setTimeout(() => runTask(id), 0);
}

function openChannel() {
  const newChannel = new MessageChannel();
  newChannel.port1.onmessage = ({ data }) => runTask(data);
  return newChannel;
}

function runTask(id) {
  const task = tasks.get(id);
  if (!task) {
    return;
  }
  tasks.delete(id);
  clearTimeout(task.timer);
  if (!tasks.size) {
    channel?.port1.close?.();
    channel = undefined;
  }
  task.fn();
}
