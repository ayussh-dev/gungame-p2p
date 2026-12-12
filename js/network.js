
  // GunGame P2P - WebRTC Mesh Networking

  // ⚠️ CHANGE THIS to your actual Render URL
  const RENDER_WSS_URL = 'wss://gungame-signaling.onrender.com';

  const SIGNALING_URL = new URLSearchParams(window.location.search).get('signal') ||
    (location.hostname === 'localhost' || location.hostname === '127.0.0.1' ? 'ws://localhost:3001' : RENDER_WSS_URL);

const ICE_SERVERS = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' }
  ]
};

class NetworkManager {
  constructor() {
    this.peerId = this.generatePeerId();
    this.room = null;
    this.signalingWs = null;
    this.peers = new Map(); // peerId -> { pc, dc, connected, lastState }
    this.pendingCandidates = new Map(); // peerId -> ICE candidate[]
    this.callbacks = {
      onPeerJoined: null,
      onPeerLeft: null,
      onStateReceived: null,
      onConnected: null,
      onError: null
    };
    this.myState = {
      id: this.peerId,
      x: 0, y: 0,
      angle: 0,
      hp: 100,
      weapon: 'pistol',
      kills: 0,
      level: 1,
      alive: true
    };
    this.sequenceNumber = 0;
    this.lastBroadcast = 0;
    this.broadcastInterval = 33; // ~30Hz
  }

  generatePeerId() {
    return 'p_' + Math.random().toString(36).substr(2, 9) + Date.now().toString(36).substr(-4);
  }

  setCallbacks(callbacks) {
    this.callbacks = { ...this.callbacks, ...callbacks };
  }

  // Room joining
  async joinRoom(roomCode) {
    this.room = roomCode || this.generateRoomCode();
    return new Promise((resolve, reject) => {
      this.connectSignaling()
        .then(() => {
          this.signalingWs.send(JSON.stringify({
            type: 'join',
            room: this.room,
            id: this.peerId
          }));
          // Wait for joined confirmation
          const timeout = setTimeout(() => reject(new Error('Join timeout')), 10000);
          const onJoined = (msg) => {
            if (msg.room === this.room) {
              clearTimeout(timeout);
              this.signalingWs.removeEventListener('message', listener);
              // Create connections to existing peers
              for (const peerId of msg.peers) {
                this.createPeerConnection(peerId, true);
              }
              resolve(this.room);
            }
          };
          const listener = (event) => {
            const msg = JSON.parse(event.data);
            if (msg.type === 'joined') onJoined(msg);
          };
          this.signalingWs.addEventListener('message', listener);
        })
        .catch(reject);
    });
  }

  generateRoomCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let i = 0; i < 6; i++) {
      code += chars[Math.floor(Math.random() * chars.length)];
    }
    return code;
  }

  connectSignaling() {
    return new Promise((resolve, reject) => {
      this.signalingWs = new WebSocket(SIGNALING_URL);

      this.signalingWs.onopen = () => {
        console.log('[Network] Connected to signaling server');
        resolve();
      };

      this.signalingWs.onerror = (err) => {
        console.error('[Network] Signaling error:', err);
        this.callbacks.onError?.('Signaling connection failed');
        reject(err);
      };

      this.signalingWs.onclose = () => {
        console.log('[Network] Signaling disconnected');
      };

      this.signalingWs.onmessage = (event) => {
        this.handleSignalingMessage(JSON.parse(event.data));
      };
    });
  }

  handleSignalingMessage(msg) {
    switch (msg.type) {
      case 'joined':
        // Handled in joinRoom promise
        break;
      case 'peer-joined':
        console.log('[Network] Peer joined:', msg.peerId);
        this.createPeerConnection(msg.peerId, false);
        this.callbacks.onPeerJoined?.(msg.peerId);
        break;
      case 'peer-left':
        console.log('[Network] Peer left:', msg.peerId);
        this.removePeer(msg.peerId);
        this.callbacks.onPeerLeft?.(msg.peerId);
        break;
      case 'offer':
        this.handleOffer(msg.from, msg.payload);
        break;
      case 'answer':
        this.handleAnswer(msg.from, msg.payload);
        break;
      case 'ice-candidate':
        this.handleIceCandidate(msg.from, msg.payload);
        break;
      case 'error':
        console.error('[Network] Signaling error:', msg.message);
        this.callbacks.onError?.(msg.message);
        break;
    }
  }

  // WebRTC Peer Connection Management
  createPeerConnection(peerId, isInitiator) {
    if (this.peers.has(peerId)) return;

    const pc = new RTCPeerConnection(ICE_SERVERS);
    const peer = {
      pc,
      dc: null,
      connected: false,
      lastState: null,
      isInitiator
    };
    this.peers.set(peerId, peer);

    // Data channel
    if (isInitiator) {
      peer.dc = pc.createDataChannel('game', { ordered: true });
      this.setupDataChannel(peerId, peer.dc);
    } else {
      pc.ondatachannel = (event) => {
        peer.dc = event.channel;
        this.setupDataChannel(peerId, peer.dc);
      };
    }

    // ICE candidates
    pc.onicecandidate = (event) => {
      if (event.candidate) {
        this.sendSignaling({
          type: 'ice-candidate',
          target: peerId,
          payload: event.candidate.toJSON()
        });
      }
    };

    // Connection state
    pc.onconnectionstatechange = () => {
      const wasConnected = peer.connected;
      peer.connected = pc.connectionState === 'connected';
      if (!wasConnected && peer.connected) {
        console.log('[Network] Connected to peer:', peerId);
        this.callbacks.onConnected?.(peerId);
        // Flush pending candidates
        this.flushPendingCandidates(peerId);
      }
    };

    // Create offer if initiator
    if (isInitiator) {
      pc.createOffer().then(offer => {
        pc.setLocalDescription(offer);
        this.sendSignaling({
          type: 'offer',
          target: peerId,
          payload: offer
        });
      }).catch(err => console.error('[Network] Create offer failed:', err));
    }

    return peer;
  }

  setupDataChannel(peerId, dc) {
    dc.onopen = () => {
      console.log('[Network] Data channel open:', peerId);
    };

    dc.onclose = () => {
      console.log('[Network] Data channel closed:', peerId);
    };

    dc.onerror = (err) => {
      console.error('[Network] Data channel error:', peerId, err);
    };

    dc.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        this.handleDataMessage(peerId, msg);
      } catch (e) {
        console.error('[Network] Invalid data message:', e);
      }
    };
  }

  handleDataMessage(peerId, msg) {
    if (msg.type === 'state') {
      const peer = this.peers.get(peerId);
      if (peer) {
        peer.lastState = msg.payload;
        this.callbacks.onStateReceived?.(peerId, msg.payload);
      }
    } else if (msg.type === 'event') {
      this.callbacks.onGameEvent?.(peerId, msg.payload);
    }
  }

  handleOffer(from, offer) {
    const peer = this.getOrCreatePeer(from, false);
    peer.pc.setRemoteDescription(new RTCSessionDescription(offer))
      .then(() => peer.pc.createAnswer())
      .then(answer => {
        peer.pc.setLocalDescription(answer);
        this.sendSignaling({
          type: 'answer',
          target: from,
          payload: answer
        });
      })
      .catch(err => console.error('[Network] Handle offer failed:', err));
  }

  handleAnswer(from, answer) {
    const peer = this.peers.get(from);
    if (peer) {
      peer.pc.setRemoteDescription(new RTCSessionDescription(answer))
        .catch(err => console.error('[Network] Handle answer failed:', err));
    }
  }

  handleIceCandidate(from, candidate) {
    const peer = this.peers.get(from);
    if (!peer) {
      // Queue for later
      if (!this.pendingCandidates.has(from)) {
        this.pendingCandidates.set(from, []);
      }
      this.pendingCandidates.get(from).push(candidate);
      return;
    }
    if (peer.pc.remoteDescription) {
      peer.pc.addIceCandidate(new RTCIceCandidate(candidate))
        .catch(err => console.error('[Network] Add ICE candidate failed:', err));
    } else {
      // Queue for later
      if (!this.pendingCandidates.has(from)) {
        this.pendingCandidates.set(from, []);
      }
      this.pendingCandidates.get(from).push(candidate);
    }
  }

  flushPendingCandidates(peerId) {
    const candidates = this.pendingCandidates.get(peerId);
    if (candidates) {
      const peer = this.peers.get(peerId);
      for (const candidate of candidates) {
        peer.pc.addIceCandidate(new RTCIceCandidate(candidate))
          .catch(err => console.error('[Network] Add queued ICE candidate failed:', err));
      }
      this.pendingCandidates.delete(peerId);
    }
  }

  getOrCreatePeer(peerId, isInitiator) {
    let peer = this.peers.get(peerId);
    if (!peer) {
      peer = this.createPeerConnection(peerId, isInitiator);
    }
    return peer;
  }

  sendSignaling(msg) {
    if (this.signalingWs?.readyState === WebSocket.OPEN) {
      this.signalingWs.send(JSON.stringify(msg));
    }
  }

  // State broadcasting
  updateMyState(state) {
    this.myState = { ...this.myState, ...state };
  }

  broadcastState() {
    const now = performance.now();
    if (now - this.lastBroadcast < this.broadcastInterval) return;
    this.lastBroadcast = now;

    const stateMsg = {
      type: 'state',
      seq: this.sequenceNumber++,
      timestamp: now,
      payload: this.myState
    };

    const data = JSON.stringify(stateMsg);
    for (const [peerId, peer] of this.peers) {
      if (peer.connected && peer.dc?.readyState === 'open') {
        peer.dc.send(data);
      }
    }
  }

  broadcastEvent(eventType, data) {
    const eventMsg = {
      type: 'event',
      eventType,
      timestamp: performance.now(),
      payload: data
    };
    const str = JSON.stringify(eventMsg);
    for (const [peerId, peer] of this.peers) {
      if (peer.connected && peer.dc?.readyState === 'open') {
        peer.dc.send(str);
      }
    }
  }

  // Peer management
  removePeer(peerId) {
    const peer = this.peers.get(peerId);
    if (peer) {
      peer.dc?.close();
      peer.pc.close();
      this.peers.delete(peerId);
      this.pendingCandidates.delete(peerId);
    }
  }

  getPeerStates() {
    const states = {};
    for (const [peerId, peer] of this.peers) {
      if (peer.lastState) {
        states[peerId] = peer.lastState;
      }
    }
    return states;
  }

  getConnectedCount() {
    let count = 0;
    for (const peer of this.peers.values()) {
      if (peer.connected) count++;
    }
    return count;
  }

  disconnect() {
    for (const peerId of this.peers.keys()) {
      this.removePeer(peerId);
    }
    if (this.signalingWs) {
      this.signalingWs.send(JSON.stringify({ type: 'leave', room: this.room, id: this.peerId }));
      this.signalingWs.close();
    }
  }
}

// Singleton instance
export const network = new NetworkManager();
