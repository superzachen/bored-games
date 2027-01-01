const { once } = require('node:events');
const { setTimeout: delay } = require('node:timers/promises');
const { WebSocket } = require('ws');

async function until(fn, description) {
  for (let i = 0; i < 100; i++) {
    const result = await fn();
    if (result) return result;
    await delay(30);
  }
  throw Error('Timed out: ' + description);
}

async function openTab(debugUrl, url, errors) {
  const { webSocketDebuggerUrl } = await (await fetch(`${debugUrl}/json/new?about:blank`, { method: 'PUT' })).json();
  const socket = new WebSocket(webSocketDebuggerUrl);
  await once(socket, 'open');
  let sequence = 0;
  const pending = new Map();
  socket.on('message', (raw) => {
    const data = JSON.parse(raw);
    if (data.id) {
      const [resolve, reject] = pending.get(data.id);
      pending.delete(data.id);
      if (data.error) reject(Error(data.error.message));
      else resolve(data.result);
    } else if (data.method === 'Runtime.exceptionThrown') {
      errors.push(data.params.exceptionDetails.exception?.description || data.params.exceptionDetails.text);
    } else if (data.method === 'Runtime.consoleAPICalled' && data.params.type === 'error') {
      errors.push(data.params.args.map(arg => arg.value ?? arg.description).join(' '));
    } else if (data.method === 'Network.responseReceived' && data.params.response.status >= 400 && data.params.response.url.startsWith(url)) {
      errors.push(`${data.params.response.status} ${data.params.response.url}`);
    }
  });
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    pending.set(++sequence, [resolve, reject]);
    socket.send(JSON.stringify({ id: sequence, method, params }));
  });
  const run = async (expression) => {
    const value = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true, userGesture: true });
    if (value.exceptionDetails) throw Error(value.exceptionDetails.exception?.description || value.exceptionDetails.text);
    return value.result.value;
  };
  const wait = (expression) => until(() => run(expression), expression);
  const click = (selector) => run(`document.querySelector(${JSON.stringify(selector)}).click()`);
  await send('Runtime.enable');
  await send('Network.enable');
  await send('Page.enable');
  await send('Page.navigate', { url });
  await wait('!!globalThis.BoardGameMultiplayer');
  return { run, wait, click, send, close: () => socket.close() };
}

module.exports = { until, openTab };
