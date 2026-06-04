/**
 * server.js
 * Main Express + Socket.io server for Spotify Jam Session.
 * Handles HTTP routes, WebSocket connections, and real-time sync.
 */

require('dotenv').config();

const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const spotifyAuth = require('./spotifyAuth');
const roomManager = require('./roomManager');

const PORT = process.env.PORT || 3001;
const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:5173';

// --- Express Setup ---
const app = express();
app.use(cors({ origin: FRONTEND_URL, credentials: true }));
app.use(express.json());

// Health check
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    rooms: roomManager.getRoomCount(),
    uptime: process.uptime(),
  });
});

// Spotify OAuth routes
app.use('/auth', spotifyAuth);

// The /callback route is at root level (Spotify redirects here)
app.get('/callback', (req, res) => {
  // Forward to the auth router's callback handler
  // We need to handle this at root because Spotify redirects to /callback
  const { code, state, error } = req.query;

  if (error) {
    return res.redirect(`${FRONTEND_URL}/?error=${encodeURIComponent(error)}`);
  }

  // Redirect to auth callback handler
  const params = new URLSearchParams(req.query);
  res.redirect(`/auth/callback?${params.toString()}`);
});

// --- HTTP Server + Socket.io ---
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: FRONTEND_URL,
    methods: ['GET', 'POST'],
    credentials: true,
  },
  pingInterval: 10000,
  pingTimeout: 5000,
});

// --- Socket.io Event Handlers ---
io.on('connection', (socket) => {
  console.log(`[Socket] Connected: ${socket.id}`);

  /**
   * CREATE_ROOM
   * Host creates a new jam room.
   */
  socket.on('create_room', ({ userId, displayName }, callback) => {
    const room = roomManager.createRoom(userId, displayName, socket.id);
    socket.join(room.code);

    console.log(`[Room] Created: ${room.code} by ${displayName} (${userId})`);

    if (callback) {
      callback({
        success: true,
        roomCode: room.code,
        room: sanitizeRoom(room),
      });
    }
  });

  /**
   * JOIN_ROOM
   * User joins an existing room.
   */
  socket.on('join_room', ({ roomCode, userId, displayName }, callback) => {
    const code = roomCode.toUpperCase();
    const room = roomManager.joinRoom(code, userId, displayName, socket.id);

    if (!room) {
      if (callback) {
        callback({ success: false, error: 'Room not found' });
      }
      return;
    }

    socket.join(code);

    console.log(`[Room] ${displayName} joined ${code}`);

    // Notify others in the room
    socket.to(code).emit('user_joined', {
      userId,
      displayName,
      participants: room.participants.map(sanitizeParticipant),
    });

    // Send full room state to the joiner (including corrected playback position)
    const currentPlayback = roomManager.getCurrentPlaybackState(code);

    if (callback) {
      callback({
        success: true,
        roomCode: code,
        room: {
          ...sanitizeRoom(room),
          playback: currentPlayback,
        },
      });
    }

    // If music is currently playing, send sync event to late joiner
    if (currentPlayback && currentPlayback.is_playing) {
      socket.emit('sync_playback', {
        trackUri: currentPlayback.trackUri,
        trackName: currentPlayback.trackName,
        artistName: currentPlayback.artistName,
        albumArt: currentPlayback.albumArt,
        position_ms: currentPlayback.position_ms,
        is_playing: true,
        serverTimestamp: Date.now(),
      });
    }
  });

  /**
   * PLAY_TRACK
   * Host starts playing a track. Broadcast sync to all clients.
   */
  socket.on('play_track', ({ roomCode, trackUri, trackName, artistName, albumArt, position_ms }) => {
    const code = roomCode.toUpperCase();

    // Find participant to verify they are in the room
    const found = roomManager.findRoomBySocketId(socket.id);
    if (!found || found.code !== code) return;

    roomManager.updatePlayback(code, {
      trackUri,
      trackName: trackName || null,
      artistName: artistName || null,
      albumArt: albumArt || null,
      position_ms: position_ms || 0,
      is_playing: true,
    });

    const syncEvent = {
      trackUri,
      trackName,
      artistName,
      albumArt,
      position_ms: position_ms || 0,
      is_playing: true,
      serverTimestamp: Date.now(),
    };

    console.log(`[Playback] ${code}: Playing ${trackName} by ${artistName}`);

    // Broadcast to ALL in room including sender
    io.to(code).emit('sync_playback', syncEvent);
  });

  /**
   * PAUSE
   * Host pauses playback.
   */
  socket.on('pause', ({ roomCode }) => {
    const code = roomCode.toUpperCase();

    const found = roomManager.findRoomBySocketId(socket.id);
    if (!found || found.code !== code) return;

    // Calculate current position before pausing
    const currentState = roomManager.getCurrentPlaybackState(code);
    const pausePosition = currentState ? currentState.position_ms : 0;

    roomManager.updatePlayback(code, {
      position_ms: pausePosition,
      is_playing: false,
    });

    const syncEvent = {
      trackUri: currentState?.trackUri,
      trackName: currentState?.trackName,
      artistName: currentState?.artistName,
      albumArt: currentState?.albumArt,
      position_ms: pausePosition,
      is_playing: false,
      serverTimestamp: Date.now(),
    };

    console.log(`[Playback] ${code}: Paused at ${pausePosition}ms`);

    io.to(code).emit('sync_playback', syncEvent);
  });

  /**
   * RESUME
   * Host resumes playback from current position.
   */
  socket.on('resume', ({ roomCode }) => {
    const code = roomCode.toUpperCase();

    const found = roomManager.findRoomBySocketId(socket.id);
    if (!found || found.code !== code) return;

    const currentState = roomManager.getCurrentPlaybackState(code);
    const resumePosition = currentState ? currentState.position_ms : 0;

    roomManager.updatePlayback(code, {
      position_ms: resumePosition,
      is_playing: true,
    });

    const syncEvent = {
      trackUri: currentState?.trackUri,
      trackName: currentState?.trackName,
      artistName: currentState?.artistName,
      albumArt: currentState?.albumArt,
      position_ms: resumePosition,
      is_playing: true,
      serverTimestamp: Date.now(),
    };

    console.log(`[Playback] ${code}: Resumed at ${resumePosition}ms`);

    io.to(code).emit('sync_playback', syncEvent);
  });

  /**
   * SEEK
   * Host seeks to a position in the track.
   */
  socket.on('seek', ({ roomCode, position_ms }) => {
    const code = roomCode.toUpperCase();

    const found = roomManager.findRoomBySocketId(socket.id);
    if (!found || found.code !== code) return;

    const currentState = roomManager.getCurrentPlaybackState(code);

    roomManager.updatePlayback(code, {
      position_ms,
    });

    const syncEvent = {
      trackUri: currentState?.trackUri,
      trackName: currentState?.trackName,
      artistName: currentState?.artistName,
      albumArt: currentState?.albumArt,
      position_ms,
      is_playing: currentState?.is_playing ?? false,
      serverTimestamp: Date.now(),
    };

    console.log(`[Playback] ${code}: Seek to ${position_ms}ms`);

    io.to(code).emit('sync_playback', syncEvent);
  });

  /**
   * ADD_TO_QUEUE
   * Any user adds a track to the queue
   */
  socket.on('add_to_queue', ({ roomCode, track }) => {
    const code = roomCode.toUpperCase();
    const found = roomManager.findRoomBySocketId(socket.id);
    if (!found || found.code !== code) return;

    const newQueue = roomManager.addTrackToQueue(code, track, {
      userId: found.participant.userId,
      displayName: found.participant.displayName,
    });

    if (newQueue) {
      console.log(`[Queue] ${code}: ${found.participant.displayName} added track ${track.name}`);
      io.to(code).emit('queue_updated', newQueue);
    }
  });

  /**
   * REMOVE_FROM_QUEUE
   * Any user removes a track from the queue
   */
  socket.on('remove_from_queue', ({ roomCode, trackId }) => {
    const code = roomCode.toUpperCase();
    const found = roomManager.findRoomBySocketId(socket.id);
    if (!found || found.code !== code) return;

    const newQueue = roomManager.removeTrackFromQueue(code, trackId);
    if (newQueue) {
      console.log(`[Queue] ${code}: Track ${trackId} removed`);
      io.to(code).emit('queue_updated', newQueue);
    }
  });

  /**
   * SEND_MESSAGE
   * User sends a chat message.
   */
  socket.on('send_message', ({ roomCode, message }) => {
    const code = roomCode.toUpperCase();

    const found = roomManager.findRoomBySocketId(socket.id);
    if (!found || found.code !== code) return;

    const chatMsg = roomManager.addChatMessage(
      code,
      found.participant.userId,
      found.participant.displayName,
      message
    );

    if (chatMsg) {
      io.to(code).emit('new_message', chatMsg);
    }
  });

  /**
   * DISCONNECT
   * Handle user disconnection.
   */
  socket.on('disconnect', () => {
    console.log(`[Socket] Disconnected: ${socket.id}`);

    const found = roomManager.findRoomBySocketId(socket.id);
    if (!found) return;

    const { code } = found;
    const result = roomManager.leaveRoom(code, socket.id);

    if (result && !result.roomDeleted) {
      const room = roomManager.getRoom(code);
      io.to(code).emit('user_left', {
        userId: result.userId,
        displayName: result.displayName,
        participants: room ? room.participants.map(sanitizeParticipant) : [],
        newHostUserId: result.newHost?.userId,
      });

      console.log(`[Room] ${result.displayName} left ${code}`);
    } else if (result?.roomDeleted) {
      console.log(`[Room] ${code} deleted (empty)`);
    }
  });
});

// --- Helpers ---

function sanitizeParticipant(p) {
  return {
    userId: p.userId,
    displayName: p.displayName,
    isHost: p.isHost,
    joinedAt: p.joinedAt,
  };
}

function sanitizeRoom(room) {
  return {
    code: room.code,
    hostUserId: room.hostUserId,
    participants: room.participants.map(sanitizeParticipant),
    playback: room.playback,
    queue: room.queue,
    chatHistory: room.chatHistory,
    createdAt: room.createdAt,
  };
}

// --- Start Server ---
server.listen(PORT, () => {
  console.log(`
  ╔══════════════════════════════════════════════╗
  ║  🎵 Spotify Jam Session Server              ║
  ║  Running on http://localhost:${PORT}            ║
  ║  Waiting for connections...                  ║
  ╚══════════════════════════════════════════════╝
  `);
});
