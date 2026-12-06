import React from 'react';
import { RaceResult, formatOrdinal } from '../types/game';
import { CarPreview } from './CarPreview';

interface FinishPodiumProps {
  result: RaceResult;
  history: RaceResult[];
  soundEnabled: boolean;
  onToggleSound: () => void;
  onRaceAgain: () => void;
  onBackToGrid: () => void;
}

export const FinishPodium: React.FC<FinishPodiumProps> = ({
  result,
  history,
  soundEnabled,
  onToggleSound,
  onRaceAgain,
  onBackToGrid,
}) => {
  const playerWon = result.isPlayerWinner;
  const playerRank = result.playerRank || (playerWon ? 1 : 2);
  const quizSummary =
    result.quizTotal > 0 ? `${result.quizCorrect}/${result.quizTotal}` : '0/0';
  const standings = result.standings ?? [];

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
            Finish Podium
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
            className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container active:scale-95 transition-transform duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              {soundEnabled ? 'volume_up' : 'volume_off'}
            </span>
          </button>
        </div>
      </header>

      <main className="flex-1 grid grid-cols-1 lg:grid-cols-[1.15fr_0.85fr] gap-gutter-md items-start">
        {/* Podium Winner & Telemetry Summary */}
        <section className="rounded-lg bg-light-surface-container-lowest p-gutter-lg shadow-sm border border-light-outline-variant flex flex-col gap-gutter-md">
          <div className="flex items-start justify-between gap-gutter-sm">
            <div>
              <div className="font-label text-label-sm text-light-on-surface-variant">
                {playerWon
                  ? '1st Place · Coastal Champion'
                  : `${formatOrdinal(playerRank)} Place · Winner: ${result.winner}`}
              </div>
              <h1
                className={`font-headline text-headline-lg mt-0.5 ${
                  playerWon ? 'text-light-primary' : 'text-light-secondary'
                }`}
              >
                {result.winner} Wins!
              </h1>
            </div>

            <span
              className={`inline-flex items-center px-3 py-1 rounded-full font-label text-label-sm shrink-0 ${
                playerWon
                  ? 'bg-light-primary text-light-on-primary'
                  : 'bg-light-secondary text-light-on-secondary'
              }`}
            >
              {formatOrdinal(playerRank)}
            </span>
          </div>

          {/* 4-Car Final Standings Podium Stage */}
          <div className="rounded-lg border border-light-outline-variant bg-light-inverse-surface p-3 sm:p-4 grid grid-cols-4 gap-2 items-end">
            {standings.map((entry, idx) => (
              <div key={entry.id} className="flex flex-col items-center gap-1.5 text-center">
                <span
                  className={`font-mono text-[11px] px-2 py-0.5 rounded tabular-nums ${
                    idx === 0
                      ? 'bg-[#FEF08A] text-[#0F172A] font-bold'
                      : 'bg-black/45 text-white/90'
                  }`}
                >
                  {formatOrdinal(idx + 1)}
                </span>
                <CarPreview
                  color={entry.color}
                  driverName={entry.shortName}
                  rankLabel={entry.rankLabel}
                  isNpc={!entry.isPlayer}
                  showNitro={idx === 0}
                  size="sm"
                />
                <span className="font-mono text-[11px] text-white/90 tabular-nums">
                  {Math.min(1000, Math.round(entry.distance))}m
                </span>
              </div>
            ))}
          </div>

          {/* 4-Metric Race Telemetry Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-gutter-sm">
            <div className="rounded bg-light-surface-container-low p-3 border border-light-outline-variant/60">
              <div className="font-label text-label-sm text-light-on-surface-variant">
                Race Time
              </div>
              <div className="font-mono text-mono-lg text-light-on-surface tabular-nums mt-0.5">
                {result.timeSeconds.toFixed(1)}s
              </div>
            </div>

            <div className="rounded bg-light-surface-container-low p-3 border border-light-outline-variant/60">
              <div className="font-label text-label-sm text-light-on-surface-variant">
                Overtakes
              </div>
              <div className="font-mono text-mono-lg text-light-on-surface tabular-nums mt-0.5">
                {result.overtakes}
              </div>
            </div>

            <div className="rounded bg-light-surface-container-low p-3 border border-light-outline-variant/60">
              <div className="font-label text-label-sm text-light-on-surface-variant">
                Top Speed
              </div>
              <div className="font-mono text-mono-lg text-light-primary tabular-nums mt-0.5">
                {result.topSpeed} <span className="text-mono-sm">km/h</span>
              </div>
            </div>

            <div className="rounded bg-light-surface-container-low p-3 border border-light-outline-variant/60">
              <div className="font-label text-label-sm text-light-on-surface-variant">
                Nitro Quiz
              </div>
              <div className="font-mono text-mono-lg text-light-on-surface tabular-nums mt-0.5">
                {quizSummary}
              </div>
            </div>
          </div>

          {/* Primary Actions */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-gutter-sm pt-1">
            <button
              type="button"
              onClick={onRaceAgain}
              className="flex-1 inline-flex items-center justify-center gap-2 py-3 px-gutter-md rounded-full bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container active:scale-[0.99] transition-all duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                replay
              </span>
              <span>Race Again</span>
            </button>

            <button
              type="button"
              onClick={onBackToGrid}
              className="flex-1 inline-flex items-center justify-center gap-2 py-3 px-gutter-md rounded-full bg-light-surface-container-low text-light-on-surface border border-light-outline-variant font-label text-label-lg hover:bg-light-surface-container active:scale-[0.99] transition-all duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                tune
              </span>
              <span>Change Setup</span>
            </button>
          </div>
        </section>

        {/* Recent Finishes Leaderboard */}
        <aside className="rounded-lg bg-light-surface-container-lowest p-gutter-md shadow-sm border border-light-outline-variant flex flex-col gap-gutter-sm">
          <div className="flex items-center justify-between">
            <h2 className="font-headline text-title-lg text-light-on-surface">
              Recent Races
            </h2>
            <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
              Last {Math.min(history.length, 6)}
            </span>
          </div>

          {history.length === 0 ? (
            <p className="font-body text-body-md text-light-on-surface-variant py-4">
              Complete a sprint to record your coastal lap times.
            </p>
          ) : (
            <div className="divide-y divide-light-outline-variant/60">
              {history.slice(0, 6).map((item, idx) => (
                <div
                  key={item.id}
                  className="py-2.5 flex items-center justify-between gap-gutter-sm"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-3 h-3 rounded-full shrink-0 border border-black/15"
                      style={{ backgroundColor: item.color }}
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <div className="font-title text-title-md text-light-on-surface truncate">
                        {item.driver}{' '}
                        <span className="font-body text-body-md text-light-on-surface-variant">
                          · {formatOrdinal(item.playerRank || (item.isPlayerWinner ? 1 : 2))} · {item.cpuLabel}
                        </span>
                      </div>
                      <div className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                        {item.overtakes} overtakes · {item.topSpeed} km/h
                      </div>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div
                      className={`font-mono text-mono-md tabular-nums ${
                        idx === 0 ? 'text-light-primary' : 'text-light-on-surface'
                      }`}
                    >
                      {item.timeSeconds.toFixed(1)}s
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </aside>
      </main>
    </div>
  );
};
