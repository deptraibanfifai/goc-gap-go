import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CallEngine } from '../src/calls/CallEngine.js';

function deferred() { let resolve; const promise = new Promise(done => { resolve = done; }); return { promise, resolve }; }
function fixture(overrides = {}) {
  const events = [], views = [];
  const tracks = [{ id: 'mic', kind: 'audio', enabled: true, stopped: false, stop() { this.stopped = true; } },
    { id: 'camera', kind: 'video', enabled: true, stopped: false, stop() { this.stopped = true; } }];
  const local = { getTracks: () => tracks };
  const pc = { connectionState: 'new', remoteDescription: null, closed: false,
    addTrack() {}, async createOffer() { return { type: 'offer', sdp: 'offer' }; },
    async createAnswer() { return { type: 'answer', sdp: 'answer' }; },
    async setLocalDescription() {}, async setRemoteDescription(description) { this.remoteDescription = description; },
    received: [], async addIceCandidate(candidate) { this.received.push(candidate); }, close() { this.closed = true; } };
  const engine = new CallEngine({ signal: async event => events.push(event), ice: async () => [],
    media: async () => local, peer: () => pc, stream: () => ({ getTracks: () => [], addTrack() {} }),
    uuid: () => 'call-1', clientId: 'tab-1', changed: view => views.push(view),
    later: () => 1, cancel: () => {}, ...overrides });
  return { engine, events, views, local, tracks, pc };
}
const person = { id: 2, name: 'Bob' };
const incoming = { callId: 'call-1', conversationId: 10, type: 'invite', from: person, data: { type: 'offer', sdp: 'offer', mode: 'video' } };

test('outgoing call sends an offer; ending releases every track and closes peer', async () => {
  const { engine, events, tracks, pc } = fixture();
  await engine.start({ id: 10 }, person, 'video');
  assert.equal(events[0].type, 'invite'); assert.equal(engine.view.phase, 'outgoing');
  engine.end(); assert.ok(tracks.every(track => track.stopped)); assert.ok(pc.closed);
  assert.equal(events.at(-1).type, 'end'); assert.equal(engine.current, null);
});
test('rejecting an incoming call never opens camera or microphone', async () => {
  let opened = 0;
  const { engine, events } = fixture({ media: async () => { opened++; throw new Error(); } });
  await engine.receive(incoming); assert.equal(engine.view.phase, 'incoming'); engine.end();
  assert.equal(opened, 0); assert.equal(events.at(-1).type, 'reject');
});
test('cancel while camera permission is pending stops late media without inviting', async () => {
  const waiting = deferred(); const { engine, local, tracks, events } = fixture({ media: () => waiting.promise });
  const start = engine.start({ id: 10 }, person, 'video'); engine.end(); waiting.resolve(local); await start;
  assert.ok(tracks.every(track => track.stopped)); assert.equal(events.length, 0);
});
test('cancel while invite request is in flight sends a matching end afterwards', async () => {
  const waiting = deferred(); const events = [];
  const { engine } = fixture({ signal: async event => { events.push(event); if (event.type === 'invite') await waiting.promise; } });
  const start = engine.start({ id: 10 }, person, 'audio');
  while (!events.length) await new Promise(done => setImmediate(done));
  engine.end(); waiting.resolve(); await start;
  assert.deepEqual(events.map(event => event.type), ['invite', 'end']);
});
test('incoming ICE waits for the offer before being applied on accept', async () => {
  const { engine, pc, events } = fixture();
  await engine.receive(incoming);
  await engine.receive({ callId: 'call-1', type: 'ice', data: { candidate: 'early' } });
  assert.equal(pc.received.length, 0);
  await engine.accept(); assert.equal(pc.received[0].candidate, 'early');
  assert.equal(events.find(event => event.type === 'answer').data.type, 'answer');
});
test('mute and camera controls change real tracks; remote end closes both', async () => {
  const { engine, tracks, pc } = fixture(); await engine.start({ id: 10 }, person, 'video');
  engine.toggle('audio'); engine.toggle('video'); assert.ok(tracks.every(track => !track.enabled));
  await engine.receive({ callId: 'call-1', type: 'end', data: {} });
  assert.ok(pc.closed); assert.ok(tracks.every(track => track.stopped));
});
test('an answer in another tab dismisses this tab without ending the shared call', async () => {
  const { engine, events } = fixture(); await engine.receive(incoming);
  await engine.receive({ callId: 'call-1', type: 'accepted', data: { clientId: 'other-tab' } });
  assert.equal(engine.view.phase, 'ended'); assert.equal(events.length, 0);
});
test('replayed end from an old call cannot terminate a newer call', async () => {
  const { engine } = fixture(); await engine.start({ id: 10 }, person, 'audio');
  await engine.receive({ callId: 'old-call', type: 'end', data: {} });
  assert.equal(engine.view.phase, 'outgoing');
});

test('a video invite can be accepted with microphone only on a single-camera computer', async () => {
  let constraints;
  const microphone = { id: 'mic', kind: 'audio', enabled: true, stop() {} };
  const { engine, events } = fixture({ media: async value => { constraints = value; return { getTracks: () => [microphone] }; } });
  await engine.receive(incoming);
  await engine.accept({ audioOnly: true });
  assert.equal(constraints.video, false);
  assert.equal(constraints.audio, true);
  assert.equal(engine.view.camera, false);
  assert.equal(events.find(event => event.type === 'answer').data.type, 'answer');
});
