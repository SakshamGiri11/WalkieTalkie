import { useCallback, useEffect, useState } from 'react';
import {
  isValidChannelCodeFormat,
  normalizeChannelCodeInput,
} from './lib/api';
import { CallRoomPage } from './pages/CallRoomPage';
import { LandingPage } from './pages/LandingPage';

function parseRoomFromLocation(): string | null {
  const match = window.location.pathname.match(/^\/call\/([^/?#]+)/i);
  if (!match) return null;
  const normalized = normalizeChannelCodeInput(decodeURIComponent(match[1]));
  return isValidChannelCodeFormat(normalized) ? normalized : null;
}

export function App() {
  const [activeRoomCode, setActiveRoomCode] = useState<string | null>(() =>
    parseRoomFromLocation(),
  );

  useEffect(() => {
    const handlePopState = () => {
      setActiveRoomCode(parseRoomFromLocation());
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigateToCall = useCallback((code: string) => {
    const normalized = normalizeChannelCodeInput(code);
    if (!isValidChannelCodeFormat(normalized)) return;
    window.history.pushState({}, '', `/call/${normalized}`);
    setActiveRoomCode(normalized);
  }, []);

  const navigateHome = useCallback(() => {
    window.history.pushState({}, '', '/');
    setActiveRoomCode(null);
  }, []);

  if (activeRoomCode) {
    return (
      <CallRoomPage
        key={activeRoomCode}
        roomCode={activeRoomCode}
        onGoHome={navigateHome}
      />
    );
  }

  return <LandingPage onNavigateToCall={navigateToCall} />;
}

export default App;
