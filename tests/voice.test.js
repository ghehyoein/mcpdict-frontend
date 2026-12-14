import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DictionaryVoice } from '../src/pages/Search/voice/player.js';

function setup(t) {
  const player = new DictionaryVoice();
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
