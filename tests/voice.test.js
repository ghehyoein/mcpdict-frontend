import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DictionaryVoice } from '../src/pages/Search/voice/player.js';

function setup(t) {
  const player = new DictionaryVoice();
  player.version = 'a'.repeat(40) + '-' + '0'.repeat(12);
  const requests = [], sounds = [], phases = [];
  globalThis.Worker = class {
    postMessage(request) { requests.push(request); }
    terminate() {}
  };
  globalThis.window = { AudioContext: class {
    async resume() {}
    async close() {}
    async decodeAudioData(buffer) { return buffer.byteLength; }
    createBufferSource() {
      return { connect() {}, start() { sounds.push(this.buffer); }, stop() {} };
    }
  } };
  t.after(() => { player.reset(); delete globalThis.Worker; delete globalThis.window; });
  const play = (ipa, table = '北京', preferred = '') => {
    player.play({ table, ipa, preferred, tones: '{}' }, phase => phases.push(phase));
  };
  return { player, requests, sounds, phases, play };
}

test('only the newest queued reading plays, even on a cache hit', async t => {
  const { player, requests, sounds, play } = setup(t);
  play('a1');
  await player.receive({ ready: true });
  play('b2');
  play('c3');
  await player.receive({ id: 1, wav: new Uint8Array(100) });
  assert.deepEqual(requests.map(r => r.ipa), ['a1', 'c3']);
  assert.deepEqual(sounds, []);
  play('a1');
  await player.receive({ id: 3, wav: new Uint8Array(200) });
  assert.deepEqual(sounds, [100]);
  play('c3');
  assert.deepEqual(sounds, [100, 200]);
});

test('reconstructions and languages have independent audio', async t => {
  const { player, requests, play, phases } = setup(t);
  play('same', '廣韻', 'first');
  await player.receive({ ready: true });
  await player.receive({ id: 1, wav: new Uint8Array(100) });
  play('same', '廣韻', 'second');
  await player.receive({ id: 2, error: true });
  assert.equal(phases.at(-1), 'unsupported');
  play('same', '中唐', 'first');
  assert.equal(requests.length, 3);
  assert.equal(requests[1].preferred, 'second');
  assert.equal(requests[2].table, '中唐');
});

test('leaving the dictionary cancels pending audio and releases the worker', async t => {
  const { player, sounds, play } = setup(t);
  play('a1');
  await player.receive({ ready: true });
  const worker = player.worker;
  player.reset();
  worker.onmessage({ data: { id: 1, wav: new Uint8Array(120) } });
  assert.equal(player.worker, null);
  assert.deepEqual(sounds, []);
});

test('sends original reading to the shared engine and scopes caches to its version', async t => {
  const { player, requests, play } = setup(t);
  play('ni［ŋ］', '白－沙上古');
  await player.receive({ ready: true });
  assert.equal(requests[0].ipa, 'ni［ŋ］');
  const first = await player.diskKey(player.current);
  const next = await player.diskKey({ ...player.current, version: 'b'.repeat(40) + '-' + '0'.repeat(12) });
  assert.notEqual(first, next);
});

test('loads current version once and ignores stale responses after reset', async t => {
  const { player, play, requests } = setup(t);
  const version = player.version;
  player.reset();
  let resolve;
  const response = new Promise(done => { resolve = done; });
  const fetch = t.mock.method(globalThis, 'fetch', () => response);
  const first = player.prepare();
  play('a1');
  assert.equal(fetch.mock.callCount(), 1);
  player.reset();
  resolve({ ok: true, json: async () => ({ version }) });
  await first;
  assert.equal(player.worker, null);
  await player.prepare();
  assert.equal(player.version, version);
  play('b2');
  await player.receive({ ready: true });
  assert.equal(requests[0].ipa, 'b2');
});

test('rejects unexpected worker paths before creating a worker', async t => {
  const { player } = setup(t);
  player.reset();
  t.mock.method(globalThis, 'fetch', async () => ({ ok: true, json: async () => ({ version: '../other' }) }));
  await player.prepare();
  assert.equal(player.worker, null);
});
