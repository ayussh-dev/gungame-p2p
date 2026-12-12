const WebSocket = require('ws');

const PORT = process.env.PORT || 3001;

// Room -> Set of connected clients
const rooms = new Map();

const wss = new WebSocket.Server({ port: PORT });

console.log(`[Signaling] Server running on port ${PORT}`);

wss.on('connection', (ws) => {
  let currentRoom = null;
  let currentId = null;

  ws.on('message', (data) => {
    try {
      const msg = JSON.parse(data.toString());
      handleMessage(ws, msg);
    } catch (e) {
      console.error('[Signaling] Invalid message:', e);
    }
  });

  ws.on('close', () => {
    if (currentRoom && currentId) {
      leaveRoom(currentRoom, currentId, ws);
    }
  });

  function handleMessage(ws, msg) {
    switch (msg.type) {
      case 'join':
        handleJoin(ws, msg);
        break;
      case 'offer':
      case 'answer':
      case 'ice-candidate':
        relayToPeer(msg);
        break;
      case 'leave':
        handleLeave(ws, msg);
        break;
    }
  }

  function handleJoin(ws, msg) {
    const { room, id } = msg;
    if (!room || !id) {
      ws.send(JSON.stringify({ type: 'error', message: 'Missing room or id' }));
      return;
    }

    // Leave previous room if any
    if (currentRoom && currentId) {
      leaveRoom(currentRoom, currentId, ws);
    }

    currentRoom = room;
    currentId = id;

    if (!rooms.has(room)) {
      rooms.set(room, new Map());
    }
    const roomClients = rooms.get(room);
    roomClients.set(id, ws);

    // Notify others in room about new peer
    for (const [peerId, peerWs] of roomClients) {
      if (peerId !== id && peerWs.readyState === WebSocket.OPEN) {
        peerWs.send(JSON.stringify({
          type: 'peer-joined',
          peerId: id
        }));
      }
    }

    // Send existing peers to new client
    const peers = [];
    for (const [peerId] of roomClients) {
      if (peerId !== id) peers.push(peerId);
    }
    ws.send(JSON.stringify({
      type: 'joined',
      room,
      id,
      peers
    }));

    console.log(`[Signaling] ${id} joined room ${room} (${roomClients.size} clients)`);
  }

  function relayToPeer(msg) {
    if (!currentRoom) return;
    const roomClients = rooms.get(currentRoom);
    if (!roomClients) return;

    const targetWs = roomClients.get(msg.target);
    if (targetWs && targetWs.readyState === WebSocket.OPEN) {
      targetWs.send(JSON.stringify({
        type: msg.type,
        from: currentId,
        payload: msg.payload
      }));
    }
  }

  function handleLeave(ws, msg) {
    if (currentRoom && currentId) {
      leaveRoom(currentRoom, currentId, ws);
      currentRoom = null;
      currentId = null;
    }
  }

  function leaveRoom(room, id, ws) {
    const roomClients = rooms.get(room);
    if (!roomClients) return;

    roomClients.delete(id);

    // Notify others
    for (const [peerId, peerWs] of roomClients) {
      if (peerWs.readyState === WebSocket.OPEN) {
        peerWs.send(JSON.stringify({
          type: 'peer-left',
          peerId: id
        }));
      }
    }

    if (roomClients.size === 0) {
      rooms.delete(room);
      console.log(`[Signaling] Room ${room} deleted (empty)`);
    } else {
      console.log(`[Signaling] ${id} left room ${room} (${roomClients.size} remaining)`);
    }
  }
});

// Health check
setInterval(() => {
  let totalClients = 0;
  for (const [, clients] of rooms) {
    totalClients += clients.size;
  }
  console.log(`[Signaling] Active rooms: ${rooms.size}, Total clients: ${totalClients}`);
}, 30000);