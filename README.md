# 🎵 Spotify Jam Session

Real-time music synchronization tool that lets two or more people listen to the same Spotify song in sync, whether they're together or apart.

## Features

- **Session Creation** — Create a Jam Room and get a shareable room code/link
- **Spotify OAuth** — Each participant authenticates with their own Spotify Premium account
- **Host Controls** — The host can search for songs, play/pause, and seek
- **Real-Time Sync** — WebSocket-based playback synchronization (<500ms drift)
- **Drift Correction** — Network latency compensation for accurate sync
- **Late Joiner Support** — New members immediately sync to current position
- **Chat Sidebar** — Real-time text chat within the room
- **Now Playing UI** — Album art, track name, artist, progress bar, and participants

## Prerequisites

- **Node.js** v18 or higher
- **Spotify Premium Account** (required for Web Playback SDK)
- **Spotify Developer App** (for OAuth credentials)

## Setup

### 1. Create a Spotify Developer App

1. Go to [Spotify Developer Dashboard](https://developer.spotify.com/dashboard)
2. Click **Create App**
3. Set the **Redirect URI** to: `http://localhost:3001/callback`
4. Note your **Client ID** and **Client Secret**

### 2. Configure Environment Variables

```bash
cd backend
cp .env.example .env
```

Edit `backend/.env` and fill in your Spotify credentials:

```env
SPOTIFY_CLIENT_ID=your_client_id_here
SPOTIFY_CLIENT_SECRET=your_client_secret_here
SPOTIFY_REDIRECT_URI=http://localhost:3001/callback
FRONTEND_URL=http://localhost:5173
PORT=3001
```

### 3. Install Dependencies

```bash
# Backend
cd backend
npm install

# Frontend
cd ../frontend
npm install
```

### 4. Run the App

Open two terminals:

**Terminal 1 — Backend:**
```bash
cd backend
npm run dev
```

**Terminal 2 — Frontend:**
```bash
cd frontend
npm run dev
```

### 5. Open the App

Navigate to [http://localhost:5173](http://localhost:5173) in your browser.

## How It Works

### Architecture

```
┌──────────────┐    WebSocket     ┌──────────────┐    Spotify API    ┌─────────┐
│   Frontend   │ ◄──────────────► │   Backend    │ ◄──────────────► │ Spotify │
│  (React/TS)  │                  │ (Express/WS) │                  │  Cloud  │
│              │    Spotify SDK   │              │                  │         │
│              │ ◄──────────────► │              │                  │         │
└──────────────┘                  └──────────────┘                  └─────────┘
```

### Sync Flow

1. **Host** selects a track and presses play
2. Server stores playback state with timestamp and broadcasts `sync_playback` to all clients
3. Each client calculates network latency: `latency = (Date.now() - serverTimestamp) / 2`
4. Client corrects position: `correctedPosition = position_ms + latency`
5. Client calls Spotify Web Playback SDK to seek to corrected position and play

### Socket.io Events

| Event | Direction | Description |
|-------|-----------|-------------|
| `create_room` | Client → Server | Host creates a new room |
| `join_room` | Client → Server | User joins an existing room |
| `play_track` | Client → Server | Host starts playing a track |
| `pause` | Client → Server | Host pauses playback |
| `resume` | Client → Server | Host resumes playback |
| `seek` | Client → Server | Host seeks to a position |
| `send_message` | Client → Server | User sends a chat message |
| `sync_playback` | Server → Client | Broadcast playback state |
| `user_joined` | Server → Client | Notify when user joins |
| `user_left` | Server → Client | Notify when user leaves |
| `new_message` | Server → Client | Broadcast chat message |
| `room_state` | Server → Client | Full state on join |

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4
- **Backend:** Node.js, Express, Socket.io
- **Spotify:** OAuth Authorization Code Flow, Web Playback SDK, Web API
- **State:** In-memory Map (no database needed)

## Troubleshooting

### "Spotify Premium is required"
The Web Playback SDK only works with Spotify Premium accounts. Free accounts can still join rooms and use chat but won't hear audio.

### "Player initialization failed"
Make sure you don't have Spotify open in another tab or the desktop app actively playing. The SDK needs to be the active device.

### Token Expires
The app automatically refreshes tokens 1 minute before expiry. If you get auth errors, try logging out and back in.

## License

MIT
