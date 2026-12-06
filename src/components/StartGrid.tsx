import React, { useState } from 'react';
import {
  CAR_LIVERIES,
  CPU_PRESETS,
  CpuTier,
  NPC_RACERS,
  RaceConfig,
  RaceResult,
  formatOrdinal,
} from '../types/game';
import { CarPreview } from './CarPreview';

interface StartGridProps {
  initialConfig: RaceConfig;
  history: RaceResult[];
  soundEnabled: boolean;
  onToggleSound: () => void;
  onStartRace: (config: RaceConfig) => void;
}

export const StartGrid: React.FC<StartGridProps> = ({
  initialConfig,
  history,
  soundEnabled,
  onToggleSound,
  onStartRace,
}) => {
  const [driverName, setDriverName] = useState(initialConfig.driverName);
  const [carColor, setCarColor] = useState(initialConfig.carColor);
  const [cpuTier, setCpuTier] = useState<CpuTier>(initialConfig.cpuTier);

  const cleanName = driverName.trim() || 'Racer';
  const selectedLivery = CAR_LIVERIES.find((l) => l.color === carColor) ?? CAR_LIVERIES[0];
  const bestWin = history
    .filter((r) => r.isPlayerWinner)
    .sort((a, b) => a.timeSeconds - b.timeSeconds)[0];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onStartRace({
      driverName: cleanName.slice(0, 14),
      carColor,
      cpuTier,
    });
  };

  return (
    <div className="min-h-screen w-full max-w-lg lg:max-w-5xl mx-auto px-gutter-md py-gutter-md flex flex-col justify-between gap-gutter-md">
      {/* Game Title & Developer Credit */}
      <header className="flex items-center justify-between gap-gutter-sm px-gutter-xs">
        <div className="flex items-center gap-gutter-sm min-w-0">
          <span className="font-headline text-title-md text-light-on-surface whitespace-nowrap">
            Car Racing Game
          </span>
          <span className="hidden sm:inline text-light-outline-variant" aria-hidden="true">
            ·
          </span>
          <span className="hidden sm:inline font-label text-label-sm text-light-primary whitespace-nowrap">
            Coastal Grand Prix
          </span>
        </div>

        <div className="flex items-center gap-gutter-sm shrink-0">
          <span className="font-label text-label-sm text-light-on-surface-variant whitespace-nowrap">
            by Shivang Singh Chauhan
          </span>
          <button
            type="button"
            onClick={onToggleSound}
            aria-label={soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
            title={soundEnabled ? 'Sound On' : 'Sound Off'}
            className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container active:scale-95 transition-transform duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              {soundEnabled ? 'volume_up' : 'volume_off'}
            </span>
          </button>
        </div>
      </header>

      <main className="flex-1 grid grid-cols-1 lg:grid-cols-[1.15fr_0.85fr] gap-gutter-md items-start">
        {/* Driver Setup Card */}
        <form
          onSubmit={handleSubmit}
          className="rounded-lg bg-light-surface-container-lowest p-gutter-lg shadow-sm border border-light-outline-variant flex flex-col gap-gutter-md"
        >
          <div>
            <h1 className="font-headline text-headline-lg text-light-on-surface tracking-tight">
              Start Grid
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant mt-1">
              Customize your car and race Maya Beginner, Shubh Pro, and Shivang Proest over 1,000m.
            </p>
          </div>

          {/* Live Coastal Asphalt Grid Preview */}
          <div className="relative rounded-lg overflow-hidden border border-light-outline-variant bg-[#86EFAC] px-3 py-4 flex items-center justify-center">
            <div className="absolute inset-y-0 left-[6%] right-[6%] bg-light-inverse-surface border-x-[6px] border-[#E2E8F0] flex justify-evenly pointer-events-none">
              <div className="w-1 h-full border-r-4 border-dashed border-[#F8FAFC]/80" />
              <div className="w-1 h-full border-r-4 border-dashed border-[#F8FAFC]/80" />
            </div>

            <div className="relative z-10 grid grid-cols-4 gap-2 sm:gap-4 items-end w-full max-w-md px-2">
              <div className="flex flex-col items-center gap-1">
                <CarPreview color={carColor} driverName={cleanName} showNitro size="sm" />
                <span className="font-mono text-[11px] text-white bg-light-primary/90 px-1.5 py-0.5 rounded whitespace-nowrap">
                  You
                </span>
              </div>

              {NPC_RACERS.map((npc) => (
                <div key={npc.id} className="flex flex-col items-center gap-1">
                  <CarPreview
                    color={npc.color}
                    driverName={npc.shortName}
                    rankLabel={npc.rank}
                    isNpc
                    size="sm"
                  />
                  <span className="font-mono text-[11px] text-white bg-black/60 px-1.5 py-0.5 rounded whitespace-nowrap">
                    {npc.rank}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Driver Name Input */}
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="driver-name-input"
              className="font-label text-label-lg text-light-on-surface"
            >
              Driver Name
            </label>
            <input
              id="driver-name-input"
              type="text"
              maxLength={14}
              value={driverName}
              onChange={(e) => setDriverName(e.target.value)}
              placeholder="Enter driver name"
              className="w-full px-3.5 py-2.5 rounded bg-light-surface-container-low border border-light-outline-variant text-light-on-surface font-body text-body-lg focus:outline-none focus:ring-2 focus:ring-light-primary focus:bg-light-surface-container-lowest transition-colors"
            />
          </div>

          {/* Car Color Picker */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="font-label text-label-lg text-light-on-surface">
                Car Livery
              </span>
              <span className="font-label text-label-sm text-light-on-surface-variant">
                {selectedLivery.name}
              </span>
            </div>
            <div className="grid grid-cols-6 gap-2">
              {CAR_LIVERIES.map((livery) => {
                const active = livery.color === carColor;
                return (
                  <button
                    key={livery.id}
                    type="button"
                    onClick={() => setCarColor(livery.color)}
                    aria-label={livery.name}
                    aria-pressed={active}
                    title={livery.name}
                    className={`h-11 rounded flex items-center justify-center border transition-transform duration-state-change active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary ${
                      active
                        ? 'border-light-on-surface ring-2 ring-light-primary ring-offset-2'
                        : 'border-light-outline-variant hover:scale-[1.03]'
                    }`}
                    style={{ backgroundColor: livery.color }}
                  >
                    {active && (
                      <span className="material-symbols-outlined text-white text-title-md" aria-hidden="true">
                        check
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Rival Pace Selector */}
          <div className="flex flex-col gap-2">
            <span className="font-label text-label-lg text-light-on-surface">
              Rival Pace
            </span>
            <div className="grid grid-cols-3 gap-1.5 p-1 rounded-lg bg-light-surface-container-low border border-light-outline-variant">
              {(Object.keys(CPU_PRESETS) as CpuTier[]).map((tier) => {
                const preset = CPU_PRESETS[tier];
                const active = cpuTier === tier;
                return (
                  <button
                    key={tier}
                    type="button"
                    onClick={() => setCpuTier(tier)}
                    aria-pressed={active}
                    className={`py-2 px-2 rounded text-center transition-colors duration-state-change whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary ${
                      active
                        ? 'bg-light-surface-container-lowest text-light-primary shadow-sm border border-light-outline-variant font-label text-label-sm'
                        : 'text-light-on-surface-variant hover:text-light-on-surface font-label text-label-sm'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Primary Launch Button */}
          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-2 py-3.5 px-gutter-lg rounded-full bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container active:scale-[0.99] transition-all duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2"
          >
            <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
              flag
            </span>
            <span>Start Race</span>
          </button>
        </form>

        {/* Track Briefing & NPC Grid */}
        <aside className="flex flex-col gap-gutter-md">
          <section className="rounded-lg bg-light-surface-container-lowest p-gutter-md shadow-sm border border-light-outline-variant flex flex-col gap-gutter-sm">
            <h2 className="font-headline text-title-lg text-light-on-surface">
              NPC Grid Lineup
            </h2>
            <div className="divide-y divide-light-outline-variant/60">
              {NPC_RACERS.map((npc) => {
                const scaledSpeed = Math.round(npc.baseSpeed * CPU_PRESETS[cpuTier].speedMultiplier);
                return (
                  <div key={npc.id} className="py-2 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-3 h-3 rounded-full shrink-0"
                        style={{ backgroundColor: npc.color }}
                        aria-hidden="true"
                      />
                      <span className="font-title text-title-md text-light-on-surface truncate">
                        {npc.name}
                      </span>
                    </div>
                    <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums shrink-0">
                      {scaledSpeed} km/h
                    </span>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="rounded-lg bg-light-surface-container-lowest p-gutter-md shadow-sm border border-light-outline-variant flex flex-col gap-gutter-sm">
            <h2 className="font-headline text-title-md text-light-on-surface">
              Controls & Nitro Boost
            </h2>
            <div className="grid grid-cols-2 gap-2 font-body text-body-md text-light-on-surface-variant">
              <div className="flex items-center justify-between bg-light-surface-container-low px-3 py-2 rounded">
                <span>Steer</span>
                <span className="font-mono text-mono-sm text-light-on-surface">← → / A D</span>
              </div>
              <div className="flex items-center justify-between bg-light-surface-container-low px-3 py-2 rounded">
                <span>Speed + / -</span>
                <span className="font-mono text-mono-sm text-light-on-surface">↑ ↓ / W S</span>
              </div>
              <div className="flex items-center justify-between bg-light-surface-container-low px-3 py-2 rounded">
                <span>Quiz Pick</span>
                <span className="font-mono text-mono-sm text-light-on-surface">1 / 2 / 3</span>
              </div>
              <div className="flex items-center justify-between bg-light-surface-container-low px-3 py-2 rounded">
                <span>Pause</span>
                <span className="font-mono text-mono-sm text-light-on-surface">Space</span>
              </div>
            </div>
            <p className="font-body text-body-md text-light-on-surface-variant pt-1">
              Use the Speed + and Speed − buttons to manage traffic, and answer the 10s Nitro Math Quiz (tables 10–20) for 240+ km/h bursts.
            </p>
          </section>

          {bestWin && (
            <section className="rounded-lg bg-light-surface-container-lowest p-gutter-md shadow-sm border border-light-outline-variant flex items-center justify-between gap-gutter-sm">
              <div className="flex flex-col">
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  Best Victory
                </span>
                <span className="font-title text-title-md text-light-on-surface">
                  {bestWin.driver} · {formatOrdinal(bestWin.playerRank || 1)}
                </span>
              </div>
              <div className="text-right">
                <div className="font-mono text-mono-lg text-light-primary tabular-nums">
                  {bestWin.timeSeconds.toFixed(1)}s
                </div>
                <div className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                  {bestWin.overtakes} overtakes
                </div>
              </div>
            </section>
          )}
        </aside>
      </main>
    </div>
  );
};
