import { useCallback, useState } from 'react';
import { FinishPodium } from './components/FinishPodium';
import { LiveTrack } from './components/LiveTrack';
import { StartGrid } from './components/StartGrid';
import {
  GameScreen,
  RaceConfig,
  RaceResult,
  loadRaceHistory,
  loadSavedConfig,
  saveConfig,
  saveRaceResult,
} from './types/game';
import { soundEngine } from './utils/sound';

export default function App() {
  const [screen, setScreen] = useState<GameScreen>('START_GRID');
  const [config, setConfig] = useState<RaceConfig>(() => loadSavedConfig());
  const [raceRunId, setRaceRunId] = useState(0);
  const [lastResult, setLastResult] = useState<RaceResult | null>(null);
  const [history, setHistory] = useState<RaceResult[]>(() => loadRaceHistory());
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => soundEngine.isEnabled());

  const handleToggleSound = useCallback(() => {
    setSoundEnabled((prev) => {
      const next = !prev;
      soundEngine.setEnabled(next);
      return next;
    });
  }, []);

  const handleStartRace = useCallback((nextConfig: RaceConfig) => {
    saveConfig(nextConfig);
    setConfig(nextConfig);
    setRaceRunId((id) => id + 1);
    setScreen('LIVE_TRACK');
  }, []);

  const handleFinishRace = useCallback((result: RaceResult) => {
    const updatedHistory = saveRaceResult(result);
    setHistory(updatedHistory);
    setLastResult(result);
    setScreen('FINISH_PODIUM');
  }, []);

  const handleRaceAgain = useCallback(() => {
    setRaceRunId((id) => id + 1);
    setScreen('LIVE_TRACK');
  }, []);

  const handleBackToGrid = useCallback(() => {
    setScreen('START_GRID');
  }, []);

  if (screen === 'LIVE_TRACK') {
    return (
      <LiveTrack
        key={raceRunId}
        config={config}
        soundEnabled={soundEnabled}
        onToggleSound={handleToggleSound}
        onExitToGrid={handleBackToGrid}
        onFinishRace={handleFinishRace}
      />
    );
  }

  if (screen === 'FINISH_PODIUM' && lastResult) {
    return (
      <FinishPodium
        result={lastResult}
        history={history}
        soundEnabled={soundEnabled}
        onToggleSound={handleToggleSound}
        onRaceAgain={handleRaceAgain}
        onBackToGrid={handleBackToGrid}
      />
    );
  }

  return (
    <StartGrid
      initialConfig={config}
      history={history}
      soundEnabled={soundEnabled}
      onToggleSound={handleToggleSound}
      onStartRace={handleStartRace}
    />
  );
}
