import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

/**
 * Callback page handles the Spotify OAuth redirect.
 * Parses tokens from the URL hash fragment and stores them in sessionStorage.
 */
export default function Callback() {
  const navigate = useNavigate();

  useEffect(() => {
    const hash = window.location.hash.substring(1);
    const params = new URLSearchParams(hash);

    const accessToken = params.get('access_token');
    const refreshToken = params.get('refresh_token');
    const expiresIn = params.get('expires_in');
    const userId = params.get('user_id');
    const displayName = params.get('display_name');
    const product = params.get('product');
    const roomCode = params.get('room_code');

    if (accessToken) {
      const expiresAt = Date.now() + (Number(expiresIn) || 3600) * 1000;

      sessionStorage.setItem('spotify_access_token', accessToken);
      sessionStorage.setItem('spotify_refresh_token', refreshToken || '');
      sessionStorage.setItem('spotify_expires_at', expiresAt.toString());
      sessionStorage.setItem('spotify_user_id', userId || '');
      sessionStorage.setItem('spotify_display_name', displayName || '');
      sessionStorage.setItem('spotify_product', product || '');

      // Navigate to the room if we have a code, otherwise go home
      if (roomCode) {
        navigate(`/?roomCode=${roomCode}`, { replace: true });
      } else {
        navigate('/', { replace: true });
      }
    } else {
      // Check for error in URL search params
      const urlParams = new URLSearchParams(window.location.search);
      const error = urlParams.get('error');
      console.error('OAuth callback error:', error || 'No access token received');
      navigate('/?error=auth_failed', { replace: true });
    }
  }, [navigate]);

  return (
    <div className="min-h-screen bg-animated-gradient flex items-center justify-center">
      <div className="text-center animate-slide-in">
        <div className="w-12 h-12 border-3 border-[var(--color-accent-violet)] border-t-transparent rounded-full animate-spin mx-auto mb-4" />
        <p className="text-[rgba(148,163,184,0.6)] text-sm">Connecting to Spotify...</p>
      </div>
    </div>
  );
}
