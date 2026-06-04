/**
 * roomManager.js
 * In-memory room state management for Spotify Jam Sessions.
 * Handles room creation, joining, leaving, playback state, and chat history.
 */

const crypto = require('crypto');

/** @type {Map<string, Room>} */
const rooms = new Map();

/**
 * @typedef {Object} Participant
 * @property {string} userId
 * @property {string} displayName
 * @property {string} socketId
 * @property {boolean} isHost
 * @property {number} joinedAt
 */

/**
 * @typedef {Object} PlaybackState
 * @property {string|null} trackUri
 * @property {string|null} trackName
 * @property {string|null} artistName
 * @property {string|null} albumArt
 * @property {number} position_ms
 * @property {boolean} is_playing
 * @property {number} lastUpdated - server timestamp when state was last set
 */

/**
 * @typedef {Object} ChatMessage
 * @property {string} id
 * @property {string} userId
 * @property {string} displayName
 * @property {string} message
 * @property {number} timestamp
 */

/**
 * @typedef {Object} Room
 * @property {string} code
 * @property {string} hostUserId
 * @property {Participant[]} participants
 * @property {PlaybackState} playback
 * @property {ChatMessage[]} chatHistory
 * @property {any[]} queue
 * @property {number} createdAt
 */

function generateRoomCode() {
  // 6-character alphanumeric code (uppercase)
  return crypto.randomBytes(3).toString('hex').toUpperCase();
}

function createRoom(hostUserId, hostDisplayName, hostSocketId) {
  let code = generateRoomCode();
  // Ensure uniqueness
  while (rooms.has(code)) {
    code = generateRoomCode();
  }

  const room = {
    code,
    hostUserId,
    participants: [
      {
        userId: hostUserId,
        displayName: hostDisplayName,
        socketId: hostSocketId,
        isHost: true,
        joinedAt: Date.now(),
      },
    ],
    playback: {
      trackUri: null,
      trackName: null,
      artistName: null,
      albumArt: null,
      position_ms: 0,
      is_playing: false,
      lastUpdated: Date.now(),
    },
    chatHistory: [],
    queue: [],
    createdAt: Date.now(),
  };

  rooms.set(code, room);
  return room;
}

function getRoom(code) {
  return rooms.get(code) || null;
}

function joinRoom(code, userId, displayName, socketId) {
  const room = rooms.get(code);
  if (!room) return null;

  // Check if user is already in the room (reconnect scenario)
  const existingIndex = room.participants.findIndex((p) => p.userId === userId);
  if (existingIndex !== -1) {
    room.participants[existingIndex].socketId = socketId;
    return room;
  }

  room.participants.push({
    userId,
    displayName,
    socketId,
    isHost: false,
    joinedAt: Date.now(),
  });

  return room;
}

function leaveRoom(code, socketId) {
  const room = rooms.get(code);
  if (!room) return null;

  const participant = room.participants.find((p) => p.socketId === socketId);
  if (!participant) return null;

  room.participants = room.participants.filter((p) => p.socketId !== socketId);

  // If host left, assign new host or delete room
  if (participant.isHost && room.participants.length > 0) {
    room.participants[0].isHost = true;
    room.hostUserId = room.participants[0].userId;
  }

  // Delete room if empty
  if (room.participants.length === 0) {
    rooms.delete(code);
    return { ...participant, roomDeleted: true };
  }

  return { ...participant, roomDeleted: false, newHost: room.participants[0] };
}

function findRoomBySocketId(socketId) {
  for (const [code, room] of rooms) {
    const participant = room.participants.find((p) => p.socketId === socketId);
    if (participant) {
      return { code, room, participant };
    }
  }
  return null;
}

function updatePlayback(code, playbackUpdate) {
  const room = rooms.get(code);
  if (!room) return null;

  room.playback = {
    ...room.playback,
    ...playbackUpdate,
    lastUpdated: Date.now(),
  };

  return room.playback;
}

/**
 * Get the current playback state with position corrected for elapsed time.
 */
function getCurrentPlaybackState(code) {
  const room = rooms.get(code);
  if (!room) return null;

  const pb = room.playback;
  if (pb.is_playing) {
    const elapsed = Date.now() - pb.lastUpdated;
    return {
      ...pb,
      position_ms: pb.position_ms + elapsed,
      lastUpdated: Date.now(),
    };
  }

  return { ...pb };
}

function addChatMessage(code, userId, displayName, message) {
  const room = rooms.get(code);
  if (!room) return null;

  const chatMsg = {
    id: crypto.randomUUID(),
    userId,
    displayName,
    message,
    timestamp: Date.now(),
  };

  room.chatHistory.push(chatMsg);

  // Keep only last 200 messages
  if (room.chatHistory.length > 200) {
    room.chatHistory = room.chatHistory.slice(-200);
  }

  return chatMsg;
}

function addTrackToQueue(code, track, addedBy) {
  const room = rooms.get(code);
  if (!room) return null;

  const queuedTrack = {
    ...track,
    id: crypto.randomUUID(),
    addedBy,
    addedAt: Date.now(),
  };

  room.queue.push(queuedTrack);
  return room.queue;
}

function removeTrackFromQueue(code, trackId) {
  const room = rooms.get(code);
  if (!room) return null;

  room.queue = room.queue.filter((t) => t.id !== trackId);
  return room.queue;
}

function isHost(code, userId) {
  const room = rooms.get(code);
  if (!room) return false;
  return room.hostUserId === userId;
}

function getRoomCount() {
  return rooms.size;
}

module.exports = {
  createRoom,
  getRoom,
  joinRoom,
  leaveRoom,
  findRoomBySocketId,
  updatePlayback,
  getCurrentPlaybackState,
  addChatMessage,
  addTrackToQueue,
  removeTrackFromQueue,
  isHost,
  getRoomCount,
};
