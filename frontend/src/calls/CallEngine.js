import { createFilteredCamera, filters } from './videoFilters.js';

// Browser-independent state machine: injectable transports/media make call races testable.
export class CallEngine {
  constructor({
    signal,
    ice,
    media,
    peer,
    stream,
    uuid,
    clientId,
    changed,
    later = (fn, ms) => globalThis.setTimeout(fn, ms),
    cancel = id => globalThis.clearTimeout(id),
  }) {
    Object.assign(this, { signal, ice, media, peer, stream, uuid, clientId, changed, later, cancel });
    this.current = null;
    this.view = null;
    this.inbound = Promise.resolve();
  }
  update(patch) {
    this.view = { ...this.view, ...patch };
    this.changed(this.view);
  }
  active(session) { return this.current === session; }
  async send(session, type, data = {}) {
    return this.signal({ callId: session.id, conversationId: session.conversationId, clientId: this.clientId, type, data });
  }
  makeSession(id, conversationId, person, mode, incoming = false) {
    const session = { id, conversationId, person, mode, incoming, candidates: [], outbound: [], ready: false, invited: incoming, timer: null };
    this.current = session;
    this.view = {
      id, person, mode, phase: incoming ? 'incoming' : 'preparing',
      muted: false, camera: false, filterId: 'original', strength: 100,
    };
    this.changed(this.view);
    session.timer = this.later(() => this.end('Không có phản hồi, cuộc gọi đã kết thúc.'), 45000);
    return session;
  }
  async start(conversation, person, mode) {
    if (this.current) throw new Error('Bạn đang có cuộc gọi khác.');
    const session = this.makeSession(this.uuid(), conversation.id, person, mode);
    try {
      await this.prepare(session);
      if (!this.active(session)) return;
      const offer = await session.pc.createOffer();
      await session.pc.setLocalDescription(offer);
      if (!this.active(session)) return;
      await this.send(session, 'invite', { type: 'offer', sdp: offer.sdp, mode });
      session.invited = true;
      // If cancel was pressed while the HTTP invite was in flight, end it remotely too.
      if (!this.active(session)) { await this.send(session, 'end'); return; }
      if (this.view.phase === 'preparing') this.update({ phase: 'outgoing' });
      this.enableCandidates(session);
    } catch (error) {
      if (this.active(session)) this.end(this.message(error));
    }
  }
  async prepare(session) {
    const local = await this.media({ audio: true, video: session.mode === 'video' && !session.audioOnly ? { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' } : false });
    if (!this.active(session)) { local.getTracks().forEach(track => track.stop()); return; }
    session.local = local;
    this.update({ localStream: local, camera: local.getTracks().some(track => track.kind === 'video' && track.enabled) });
    const iceServers = await this.ice();
    if (!this.active(session)) return;
    const pc = this.peer({ iceServers });
    session.pc = pc;
    session.remote = this.stream();
    local.getTracks().forEach(track => {
      const sender = pc.addTrack(track, local);
      if (track.kind === 'video') {
        session.camera = track;
        session.videoSender = sender;
        this.update({ canFilter: !!sender?.replaceTrack });
      }
    });
    // A disabled WebRTC video track normally looks like a black picture to the
    // other participant. Send the actual camera/mic switches over the peer link.
    if (session.incoming) {
      pc.ondatachannel = ({ channel }) => {
        if (channel.label === 'media-state') this.bindMediaState(session, channel);
      };
    } else if (pc.createDataChannel) {
      this.bindMediaState(session, pc.createDataChannel('media-state'));
    }
    pc.onicecandidate = event => {
      if (!event.candidate || !this.active(session)) return;
      const candidate = event.candidate.toJSON();
      if (!session.ready) session.outbound.push(candidate);
      else this.queueCandidate(session, candidate);
    };
    pc.ontrack = event => {
      if (!this.active(session)) return;
      if (!session.remote.getTracks().some(track => track.id === event.track.id)) session.remote.addTrack(event.track);
      this.update({ remoteStream: session.remote });
    };
    pc.onconnectionstatechange = () => {
      if (!this.active(session)) return;
      if (pc.connectionState === 'connected') {
        this.cancel(session.timer); this.cancel(session.disconnectTimer);
        this.update({ phase: 'connected', connectedAt: this.view.connectedAt || Date.now() });
      } else if (pc.connectionState === 'failed') this.end('Không kết nối được. Mạng khác nhau có thể cần máy chủ TURN.');
      else if (pc.connectionState === 'disconnected') {
        this.update({ phase: 'reconnecting' });
        this.cancel(session.disconnectTimer);
        session.disconnectTimer = this.later(() => { if (this.active(session)) this.end('Kết nối cuộc gọi bị gián đoạn.'); }, 10000);
      }
    };
    local.getTracks().forEach(track => {
      track.onended = () => { if (this.active(session)) this.end('Camera hoặc microphone đã ngắt kết nối.'); };
    });
  }
  bindMediaState(session, channel) {
    session.stateChannel = channel;
    channel.onopen = () => this.sendMediaState(session);
    channel.onmessage = ({ data }) => {
      if (!this.active(session) || typeof data !== 'string' || data.length > 128) return;
      let state;
      try { state = JSON.parse(data); } catch { return; }
      if (typeof state?.camera === 'boolean' && typeof state?.muted === 'boolean') {
        this.update({ remoteCamera: state.camera, remoteMuted: state.muted });
      }
    };
    if (channel.readyState === 'open') this.sendMediaState(session);
  }
  sendMediaState(session) {
    if (!this.active(session) || session.stateChannel?.readyState !== 'open') return;
    const { camera, muted } = this.view;
    session.stateChannel.send(JSON.stringify({ camera, muted }));
  }
  queueCandidate(session, candidate) {
    session.sending = (session.sending || Promise.resolve()).then(async () => {
      if (this.active(session)) await this.send(session, 'ice', candidate);
    }).catch(error => { if (this.active(session)) this.end(this.message(error)); });
  }
  enableCandidates(session) {
    session.ready = true;
    session.outbound.splice(0).forEach(candidate => this.queueCandidate(session, candidate));
  }
  receive(event) {
    this.inbound = this.inbound.then(() => this.handle(event)).catch(error => {
      if (this.current?.id === event.callId) this.end(this.message(error));
    });
    return this.inbound;
  }
  async handle(event) {
    if (event.type === 'invite') {
      if (this.current?.id === event.callId) return;
      if (this.current) {
        await this.signal({ callId: event.callId, conversationId: event.conversationId, clientId: this.clientId, type: 'reject', data: {} });
        return;
      }
      const session = this.makeSession(event.callId, event.conversationId, event.from, event.data.mode || 'audio', true);
      session.offer = { type: 'offer', sdp: event.data.sdp };
      return;
    }
    const session = this.current;
    if (!session || event.callId !== session.id) return;
    if (event.type === 'end' || event.type === 'reject') {
      this.finish(event.type === 'reject' ? 'Cuộc gọi đã bị từ chối.' : event.data?.reason || 'Cuộc gọi đã kết thúc.');
    } else if (event.type === 'accepted') {
      if (event.data.clientId !== this.clientId) this.finish('Cuộc gọi đã được nhận ở tab khác.');
    } else if (event.type === 'answer' && !session.incoming && session.pc) {
      await session.pc.setRemoteDescription({ type: 'answer', sdp: event.data.sdp });
      await this.flushRemote(session);
      if (this.active(session)) this.connecting(session);
    } else if (event.type === 'ice') {
      if (!session.pc?.remoteDescription) session.candidates.push(event.data);
      else await session.pc.addIceCandidate(event.data);
    }
  }
  async flushRemote(session) {
    for (const candidate of session.candidates.splice(0)) {
      if (this.active(session)) await session.pc.addIceCandidate(candidate);
    }
  }
  connecting(session) {
    if (!this.active(session)) return;
    this.cancel(session.timer);
    session.timer = null;
    if (session.pc?.connectionState === 'connected' || this.view.phase === 'connected') return;
    this.update({ phase: 'connecting' });
    session.timer = this.later(() => {
      if (this.active(session) && session.pc?.connectionState !== 'connected') {
        this.end('Quá thời gian kết nối. Hãy kiểm tra mạng hoặc cấu hình TURN.');
      }
    }, 30000);
  }
  async accept({ audioOnly = false } = {}) {
    const session = this.current;
    if (!session?.incoming || this.view.phase !== 'incoming') return;
    session.audioOnly = audioOnly;
    this.update({ phase: 'preparing', audioOnly });
    try {
      await this.prepare(session);
      if (!this.active(session)) return;
      await session.pc.setRemoteDescription(session.offer);
      await this.flushRemote(session);
      const answer = await session.pc.createAnswer();
      await session.pc.setLocalDescription(answer);
      if (!this.active(session)) return;
      await this.send(session, 'answer', { type: 'answer', sdp: answer.sdp, mode: session.mode });
      if (!this.active(session)) return;
      this.enableCandidates(session);
      this.connecting(session);
    } catch (error) { if (this.active(session)) this.end(this.message(error)); }
  }
  toggle(kind) {
    const session = this.current;
    const tracks = session?.local?.getTracks().filter(track => track.kind === kind) || [];
    if (!tracks.length) return;
    const enabled = !tracks[0].enabled;
    tracks.forEach(track => { track.enabled = enabled; });
    if (kind === 'video') session.effects?.setEnabled(enabled);
    this.update(kind === 'audio' ? { muted: !enabled } : { camera: enabled });
    this.sendMediaState(session);
  }
  async setFilter(id, strength = this.view?.strength) {
    const session = this.current;
    const filter = filters.find(item => item.id === id);
    if (!session?.camera?.enabled || !filter || this.view.switchingFilter || !Number.isFinite(strength)) return;
    const amount = Math.max(0, Math.min(100, strength));
    const selection = { filterId: id, strength: amount, filterError: '' };
    if (id === this.view.filterId && id === 'original') {
      this.update(selection);
      return;
    }
    if (id !== 'original' && session.effects) {
      session.effects.setEffect(filter, amount);
      this.update(selection);
      return;
    }
    this.update({ switchingFilter: true, filterError: '' });
    try {
      if (id === 'original') {
        await session.videoSender.replaceTrack(session.camera);
        if (!this.active(session)) return;
        session.effects.stop();
        session.effects = null;
        this.update({ ...selection, previewStream: null });
      } else {
        session.effects = createFilteredCamera(session.camera, filter, amount);
        const previewStream = await session.effects.start();
        if (!this.active(session)) return;
        await session.videoSender.replaceTrack(previewStream.getVideoTracks()[0]);
        if (this.active(session)) this.update({ ...selection, previewStream });
      }
    } catch {
      if (!this.active(session)) return;
      if (id !== 'original') {
        session.effects?.stop();
        session.effects = null;
      }
      this.update({ filterError: id === 'original'
        ? 'Chưa thể trở về hình gốc. Hãy thử lại.'
        : 'Thiết bị chưa áp dụng được bộ lọc. Camera vẫn gửi hình gốc.' });
    } finally {
      if (this.active(session)) this.update({ switchingFilter: false });
    }
  }
  end(reason = 'Cuộc gọi đã kết thúc.') {
    const session = this.current;
    if (!session) return;
    const type = session.incoming && this.view.phase === 'incoming' ? 'reject' : 'end';
    this.finish(reason);
    if (session.invited) this.send(session, type).catch(() => {});
  }
  finish(reason) {
    const session = this.current;
    this.current = null;
    if (!session) return;
    this.cancel(session.timer); this.cancel(session.disconnectTimer);
    if (session.pc) {
      session.pc.ondatachannel = null;
      if (session.stateChannel) {
        session.stateChannel.onmessage = null;
        session.stateChannel.onopen = null;
        session.stateChannel.close();
      }
      session.pc.onconnectionstatechange = null;
      session.pc.onicecandidate = null; session.pc.ontrack = null;
      session.pc.close();
    }
    session.effects?.stop();
    session.local?.getTracks().forEach(track => { track.onended = null; track.stop(); });
    session.remote?.getTracks().forEach(track => track.stop());
    this.update({ phase: 'ended', reason, endedAt: Date.now(), localStream: null, remoteStream: null, previewStream: null });
  }
  dispose() { this.end(); }
  message(error) {
    if (error.name === 'NotAllowedError') return 'Chưa được cấp quyền camera/microphone. Hãy cho phép trong trình duyệt rồi gọi lại.';
    if (error.name === 'NotFoundError') return 'Không tìm thấy camera hoặc microphone. Bạn có thể thử gọi thoại.';
    if (error.name === 'NotReadableError') return 'Camera hoặc microphone đang bận hoặc không mở được.';
    return error.response?.data?.message || error.message || 'Không thực hiện được cuộc gọi.';
  }
}
