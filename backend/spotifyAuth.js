/**
 * spotifyAuth.js
 * Spotify OAuth Authorization Code Flow routes.
 * Handles /login, /callback, and /refresh-token endpoints.
 */

const express = require('express');
const crypto = require('crypto');
const router = express.Router();

const CLIENT_ID = process.env.SPOTIFY_CLIENT_ID;
const CLIENT_SECRET = process.env.SPOTIFY_CLIENT_SECRET;
const REDIRECT_URI = process.env.SPOTIFY_REDIRECT_URI;
const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:5173';

const SCOPES = [
  'streaming',
  'user-read-email',
  'user-read-private',
  'user-read-playback-state',
  'user-modify-playback-state',
].join(' ');

// Store state tokens temporarily (for CSRF protection)
const stateTokens = new Map();

/**
 * GET /auth/login
 * Redirects user to Spotify authorization page.
 * Optional query param: ?roomCode=XXXX (to redirect back after auth)
 */
router.get('/login', (req, res) => {
  const state = crypto.randomBytes(16).toString('hex');
  const roomCode = req.query.roomCode || '';

  // Store state with roomCode for post-auth redirect
  stateTokens.set(state, { roomCode, createdAt: Date.now() });

  // Clean up old state tokens (older than 10 minutes)
  const tenMinutesAgo = Date.now() - 10 * 60 * 1000;
  for (const [key, value] of stateTokens) {
    if (value.createdAt < tenMinutesAgo) {
      stateTokens.delete(key);
    }
  }

  const params = new URLSearchParams({
    response_type: 'code',
    client_id: CLIENT_ID,
    scope: SCOPES,
    redirect_uri: REDIRECT_URI,
    state: state,
    show_dialog: 'true',
  });

  res.redirect(`https://accounts.spotify.com/authorize?${params.toString()}`);
});

/**
 * GET /callback
 * Handles Spotify OAuth callback, exchanges code for tokens,
 * then redirects to frontend with tokens in URL hash.
 */
router.get('/callback', async (req, res) => {
  const { code, state, error } = req.query;

  if (error) {
    return res.redirect(`${FRONTEND_URL}/?error=${encodeURIComponent(error)}`);
  }

  if (!state || !stateTokens.has(state)) {
    return res.redirect(`${FRONTEND_URL}/?error=state_mismatch`);
  }

  const { roomCode } = stateTokens.get(state);
  stateTokens.delete(state);

  try {
    const tokenResponse = await fetch('https://accounts.spotify.com/api/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Authorization: 'Basic ' + Buffer.from(`${CLIENT_ID}:${CLIENT_SECRET}`).toString('base64'),
      },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code: code,
        redirect_uri: REDIRECT_URI,
      }),
    });

    if (!tokenResponse.ok) {
      const errorData = await tokenResponse.text();
      console.error('Token exchange failed:', errorData);
      return res.redirect(`${FRONTEND_URL}/?error=token_exchange_failed`);
    }

    const data = await tokenResponse.json();

    // Fetch user profile to get display name and ID
    const profileResponse = await fetch('https://api.spotify.com/v1/me', {
      headers: { Authorization: `Bearer ${data.access_token}` },
    });

    let userId = 'unknown';
    let displayName = 'Unknown User';
    let product = 'free';

    if (profileResponse.ok) {
      const profile = await profileResponse.json();
      userId = profile.id;
      displayName = profile.display_name || profile.id;
      product = profile.product || 'free';
    }

    // Build redirect URL with tokens in hash fragment (not exposed to server logs)
    const params = new URLSearchParams({
      access_token: data.access_token,
      refresh_token: data.refresh_token,
      expires_in: data.expires_in.toString(),
      user_id: userId,
      display_name: displayName,
      product: product,
    });

    if (roomCode) {
      params.set('room_code', roomCode);
    }

    res.redirect(`${FRONTEND_URL}/callback#${params.toString()}`);
  } catch (err) {
    console.error('OAuth callback error:', err);
    res.redirect(`${FRONTEND_URL}/?error=server_error`);
  }
});

/**
 * POST /auth/refresh
 * Refreshes an expired access token.
 * Body: { refresh_token: string }
 */
router.post('/refresh', async (req, res) => {
  const { refresh_token } = req.body;

  if (!refresh_token) {
    return res.status(400).json({ error: 'refresh_token is required' });
  }

  try {
    const tokenResponse = await fetch('https://accounts.spotify.com/api/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Authorization: 'Basic ' + Buffer.from(`${CLIENT_ID}:${CLIENT_SECRET}`).toString('base64'),
      },
      body: new URLSearchParams({
        grant_type: 'refresh_token',
        refresh_token: refresh_token,
      }),
    });

    if (!tokenResponse.ok) {
      const errorData = await tokenResponse.text();
      console.error('Token refresh failed:', errorData);
      return res.status(tokenResponse.status).json({ error: 'refresh_failed' });
    }

    const data = await tokenResponse.json();

    res.json({
      access_token: data.access_token,
      expires_in: data.expires_in,
      // Spotify may return a new refresh token
      refresh_token: data.refresh_token || refresh_token,
    });
  } catch (err) {
    console.error('Token refresh error:', err);
    res.status(500).json({ error: 'server_error' });
  }
});

module.exports = router;
