import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  CPU_PRESETS,
  MathQuiz,
  NPC_RACERS,
  RACE_DISTANCE,
  RaceConfig,
  RaceResult,
  StandingEntry,
  formatOrdinal,
} from '../types/game';
import { soundEngine } from '../utils/sound';

interface LiveTrackProps {
  config: RaceConfig;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onExitToGrid: () => void;
  onFinishRace: (result: RaceResult) => void;
}

interface HudState {
  positionLabel: string;
  overtakes: number;
  speed: number;
  cruiseTarget: number;
  distance: number;
  progressPct: number;
  quizTimerLabel: string;
  nitroActive: boolean;
  quizCorrect: number;
  quizTotal: number;
  standings: StandingEntry[];
}

interface ToastState {
  message: string;
  tone: 'secondary' | 'primary';
}

const LANES = 3;
const MIN_CRUISE_SPEED = 95;
const MAX_CRUISE_SPEED = 220;
const INITIAL_CRUISE_SPEED = 175;
const SPEED_STEP = 15;

function laneToXRatio(lane: number): number {
  return 0.22 + lane * 0.28;
}

function generateMathQuiz(): MathQuiz {
  const table = 10 + Math.floor(Math.random() * 11); // 10 to 20
  const mult = 2 + Math.floor(Math.random() * 9); // 2 to 10
  const answer = table * mult;
  const distractors = new Set<number>([answer]);

  while (distractors.size < 3) {
    const offset = (Math.floor(Math.random() * 5) + 1) * (Math.random() < 0.5 ? -2 : 2);
    const candidate = answer + offset;
    if (candidate > 0) distractors.add(candidate);
  }

  const options = Array.from(distractors).sort(() => Math.random() - 0.5);
  return {
    question: `${table} × ${mult} = ?`,
    answer,
    options,
  };
}

export const LiveTrack: React.FC<LiveTrackProps> = ({
  config,
  soundEnabled,
  onToggleSound,
  onExitToGrid,
  onFinishRace,
}) => {
  const cpuPreset = CPU_PRESETS[config.cpuTier];
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const toastTimeoutRef = useRef<number | null>(null);
  const touchStartXRef = useRef<number | null>(null);

  const [paused, setPaused] = useState(false);
  const [activeQuiz, setActiveQuiz] = useState<MathQuiz | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [hud, setHud] = useState<HudState>(() => {
    const initialStandings: StandingEntry[] = [
      {
        id: 'player',
        name: config.driverName,
        shortName: config.driverName,
        color: config.carColor,
        isPlayer: true,
        distance: 18,
      },
      ...NPC_RACERS.map((npc) => ({
        id: npc.id,
        name: npc.name,
        shortName: npc.shortName,
        rankLabel: npc.rank,
        color: npc.color,
        isPlayer: false,
        distance: npc.startDist,
      })),
    ].sort((a, b) => b.distance - a.distance);

    return {
      positionLabel: '1st',
      overtakes: 0,
      speed: 145,
      cruiseTarget: INITIAL_CRUISE_SPEED,
      distance: 18,
      progressPct: 2,
      quizTimerLabel: 'Nitro 10s',
      nitroActive: false,
      quizCorrect: 0,
      quizTotal: 0,
      standings: initialStandings,
    };
  });

  // Mutable simulation state inside ref for 60fps canvas loop
  const simRef = useRef({
    paused: false,
    finished: false,
    elapsedSeconds: 0,
    scrollOffset: 0,
    quizCountdown: 10,
    quizActive: false,
    currentAnswer: 0,
    quizCorrect: 0,
    quizTotal: 0,
    player: {
      lane: 1,
      xRatio: 0.5,
      targetXRatio: 0.5,
      dist: 18,
      speed: 145,
      cruiseSpeed: INITIAL_CRUISE_SPEED,
      nitroSpeed: 245,
      maxReached: INITIAL_CRUISE_SPEED,
      overtakes: 0,
      bumpTimer: 0,
      nitroTimer: 0,
      penaltyTimer: 0,
    },
    npcs: NPC_RACERS.map((npc) => ({
      id: npc.id,
      name: npc.name,
      shortName: npc.shortName,
      rank: npc.rank,
      color: npc.color,
      lane: npc.startLane,
      xRatio: laneToXRatio(npc.startLane),
      targetXRatio: laneToXRatio(npc.startLane),
      dist: npc.startDist,
      speed: Math.round(npc.baseSpeed * cpuPreset.speedMultiplier),
      aiTimer: Math.random() * 0.5,
      wasAhead: false,
    })),
    traffic: [
      { lane: 0, xRatio: 0.22, relY: -180, speed: 78, color: '#F59E0B', passed: false },
      { lane: 1, xRatio: 0.5, relY: -360, speed: 84, color: '#0284C7', passed: false },
      { lane: 2, xRatio: 0.78, relY: -540, speed: 74, color: '#64748B', passed: false },
    ],
  });

  const showToast = useCallback((message: string, tone: 'secondary' | 'primary' = 'secondary') => {
    setToast({ message, tone });
    if (toastTimeoutRef.current !== null) {
      window.clearTimeout(toastTimeoutRef.current);
    }
    toastTimeoutRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimeoutRef.current = null;
    }, 1100);
  }, []);

  const steer = useCallback((dir: -1 | 1) => {
    const sim = simRef.current;
    if (sim.paused || sim.finished) return;
    const nextLane = Math.max(0, Math.min(LANES - 1, sim.player.lane + dir));
    if (nextLane !== sim.player.lane) {
      sim.player.lane = nextLane;
      sim.player.targetXRatio = laneToXRatio(nextLane);
      soundEngine.playSteer();
    }
  }, []);

  const changeSpeed = useCallback(
    (delta: number) => {
      const sim = simRef.current;
      if (sim.paused || sim.finished) return;
      const p = sim.player;
      const nextCruise = Math.max(
        MIN_CRUISE_SPEED,
        Math.min(MAX_CRUISE_SPEED, p.cruiseSpeed + delta)
      );
      if (nextCruise === p.cruiseSpeed) {
        showToast(
          delta > 0 ? `Max Cruise ${MAX_CRUISE_SPEED} km/h` : `Min Cruise ${MIN_CRUISE_SPEED} km/h`,
          delta > 0 ? 'primary' : 'secondary'
        );
        return;
      }

      p.cruiseSpeed = nextCruise;
      if (p.nitroTimer <= 0) {
        p.speed = Math.max(MIN_CRUISE_SPEED - 10, Math.min(MAX_CRUISE_SPEED, p.speed + delta));
        p.maxReached = Math.max(p.maxReached, Math.round(p.speed));
      }
      soundEngine.playSteer();
      setHud((prev) => ({
        ...prev,
        cruiseTarget: nextCruise,
        speed: Math.round(p.speed),
      }));
    },
    [showToast]
  );

  const togglePause = useCallback(() => {
    const sim = simRef.current;
    if (sim.finished) return;
    sim.paused = !sim.paused;
    setPaused(sim.paused);
  }, []);

  const answerQuiz = useCallback(
    (selectedVal: number) => {
      const sim = simRef.current;
      if (!sim.quizActive || sim.paused || sim.finished) return;

      sim.quizActive = false;
      sim.quizTotal += 1;
      sim.quizCountdown = 10;
      setActiveQuiz(null);

      if (selectedVal === sim.currentAnswer) {
        sim.quizCorrect += 1;
        sim.player.nitroTimer = 3.5;
        sim.player.penaltyTimer = 0;
        sim.player.speed = Math.max(sim.player.nitroSpeed, sim.player.cruiseSpeed + 30);
        sim.player.maxReached = Math.max(sim.player.maxReached, Math.round(sim.player.speed));
        soundEngine.playNitroBoost();
        showToast('Correct! Nitro Boost!', 'primary');
      } else {
        sim.player.nitroTimer = 0;
        sim.player.penaltyTimer = 2.5;
        sim.player.speed = Math.max(85, sim.player.speed - 55);
        soundEngine.playPenalty();
        showToast('Wrong! Speed Decreased', 'secondary');
      }
    },
    [showToast]
  );

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        steer(-1);
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        steer(1);
      } else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        changeSpeed(SPEED_STEP);
      } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        e.preventDefault();
        changeSpeed(-SPEED_STEP);
      } else if (e.key === ' ') {
        e.preventDefault();
        togglePause();
      } else if (activeQuiz && (e.key === '1' || e.key === '2' || e.key === '3')) {
        const idx = Number(e.key) - 1;
        const val = activeQuiz.options[idx];
        if (typeof val === 'number') {
          answerQuiz(val);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeQuiz, answerQuiz, changeSpeed, steer, togglePause]);

  // Main Canvas animation & physics loop
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resizeCanvas = () => {
      const rect = container.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(320, Math.floor(rect.width * dpr));
      canvas.height = Math.max(380, Math.floor(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resizeCanvas();
    const resizeObserver = new ResizeObserver(resizeCanvas);
    resizeObserver.observe(container);
    window.addEventListener('resize', resizeCanvas);

    const drawCar = (
      cx: number,
      cy: number,
      w: number,
      h: number,
      bodyColor: string,
      stripeColor: string | null,
      primaryLabel: string | null,
      secondaryLabel: string | null,
      isPlayer: boolean,
      hasNitro: boolean
    ) => {
      ctx.save();
      ctx.translate(cx, cy);

      // Nitro exhaust flame
      if (hasNitro) {
        ctx.fillStyle = '#F97316';
        ctx.beginPath();
        ctx.moveTo(-8, h / 2);
        ctx.lineTo(0, h / 2 + 18 + Math.random() * 8);
        ctx.lineTo(8, h / 2);
        ctx.closePath();
        ctx.fill();
      }

      // Shadow
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath();
      ctx.roundRect(-w / 2 + 3, -h / 2 + 4, w, h, 8);
      ctx.fill();

      // Car body
      ctx.fillStyle = bodyColor;
      ctx.beginPath();
      ctx.roundRect(-w / 2, -h / 2, w, h, 8);
      ctx.fill();

      // Racing stripe
      if (stripeColor) {
        ctx.fillStyle = stripeColor;
        ctx.fillRect(-3, -h / 2 + 2, 6, h - 4);
      }

      // Windshield
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.roundRect(-w / 2 + 5, -h / 4, w - 10, h * 0.24, 4);
      ctx.fill();

      // Headlights
      ctx.fillStyle = '#FEF08A';
      ctx.fillRect(-w / 2 + 4, -h / 2 + 1, 6, 4);
      ctx.fillRect(w / 2 - 10, -h / 2 + 1, 6, 4);

      // Name & rank tag directly on the car roof/hood
      if (primaryLabel) {
        const shortPrimary =
          primaryLabel.length > 10 ? `${primaryLabel.slice(0, 9)}…` : primaryLabel;
        ctx.font = '700 10px Commissioner, sans-serif';
        ctx.textAlign = 'center';
        const primaryWidth = ctx.measureText(shortPrimary).width;

        let secondaryWidth = 0;
        if (secondaryLabel) {
          ctx.font = '600 8.5px Commissioner, sans-serif';
          secondaryWidth = ctx.measureText(secondaryLabel).width;
        }

        const tagW = Math.max(46, Math.max(primaryWidth, secondaryWidth) + 12);
        const tagH = secondaryLabel ? 25 : 16;
        const tagY = secondaryLabel ? -1 : 2;

        ctx.fillStyle = isPlayer ? 'rgba(0, 55, 176, 0.94)' : 'rgba(15, 23, 42, 0.92)';
        ctx.beginPath();
        ctx.roundRect(-tagW / 2, tagY, tagW, tagH, 6);
        ctx.fill();

        ctx.fillStyle = '#FFFFFF';
        ctx.font = '700 10px Commissioner, sans-serif';
        ctx.fillText(shortPrimary, 0, tagY + 11);

        if (secondaryLabel) {
          ctx.fillStyle = '#FEF08A';
          ctx.font = '600 8.5px Commissioner, sans-serif';
          ctx.fillText(secondaryLabel, 0, tagY + 21);
        }
      }

      ctx.restore();
    };

    const buildStandings = (): StandingEntry[] => {
      const sim = simRef.current;
      const entries: StandingEntry[] = [
        {
          id: 'player',
          name: config.driverName,
          shortName: config.driverName,
          color: config.carColor,
          isPlayer: true,
          distance: sim.player.dist,
        },
        ...sim.npcs.map((npc) => ({
          id: npc.id,
          name: npc.name,
          shortName: npc.shortName,
          rankLabel: npc.rank,
          color: npc.color,
          isPlayer: false,
          distance: npc.dist,
        })),
      ];
      return entries.sort((a, b) => b.distance - a.distance);
    };

    let rafId = 0;
    let lastTime = performance.now();
    let hudSyncAccum = 0;

    const update = (dt: number) => {
      const sim = simRef.current;
      if (sim.paused || sim.finished) return;

      sim.elapsedSeconds += dt;

      // 10-second Nitro Math Quiz countdown
      let quizTimerLabel = 'Quiz!';
      if (!sim.quizActive) {
        sim.quizCountdown -= dt;
        if (sim.quizCountdown <= 0) {
          const nextQuiz = generateMathQuiz();
          sim.quizActive = true;
          sim.currentAnswer = nextQuiz.answer;
          soundEngine.playQuizAppear();
          setActiveQuiz(nextQuiz);
          quizTimerLabel = 'Quiz!';
        } else {
          quizTimerLabel = `Nitro ${Math.max(1, Math.ceil(sim.quizCountdown))}s`;
        }
      }

      // Automatic acceleration toward player's chosen cruiseSpeed, plus nitro and penalty
      const p = sim.player;
      if (p.nitroTimer > 0) {
        p.nitroTimer -= dt;
        p.speed = Math.max(p.nitroSpeed, p.cruiseSpeed + 30);
      } else if (p.penaltyTimer > 0) {
        p.penaltyTimer -= dt;
        p.speed = Math.max(85, p.speed - 20 * dt);
      } else if (p.bumpTimer > 0) {
        p.bumpTimer -= dt;
        p.speed = Math.max(95, p.speed - 35 * dt);
      } else if (p.speed < p.cruiseSpeed) {
        p.speed = Math.min(p.cruiseSpeed, p.speed + 28 * dt);
      } else if (p.speed > p.cruiseSpeed) {
        p.speed = Math.max(p.cruiseSpeed, p.speed - 34 * dt);
      }

      p.maxReached = Math.max(p.maxReached, Math.round(p.speed));
      p.xRatio += (p.targetXRatio - p.xRatio) * Math.min(1, dt * 12);
      p.dist += (p.speed / 12) * dt;
      sim.scrollOffset = (sim.scrollOffset + p.speed * 2.2 * dt) % 64;

      // Named NPC racers AI & overtaking
      sim.npcs.forEach((npc) => {
        npc.aiTimer -= dt;
        if (npc.aiTimer <= 0) {
          npc.aiTimer = 0.55 + Math.random() * 0.25;
          const relYFromPlayer = (p.dist - npc.dist) * 14;
          const trafficAhead = sim.traffic.some(
            (t) => t.lane === npc.lane && t.relY < relYFromPlayer && t.relY > relYFromPlayer - 160
          );
          const npcAhead = sim.npcs.some(
            (other) =>
              other.id !== npc.id &&
              other.lane === npc.lane &&
              other.dist > npc.dist &&
              other.dist - npc.dist < 10
          );
          if (trafficAhead || npcAhead) {
            const options = [0, 1, 2].filter((l) => l !== npc.lane);
            npc.lane = options[Math.floor(Math.random() * options.length)];
            npc.targetXRatio = laneToXRatio(npc.lane);
          }
        }

        const wasAhead = npc.dist > p.dist;
        npc.xRatio += (npc.targetXRatio - npc.xRatio) * Math.min(1, dt * 9);
        npc.dist += (npc.speed / 12) * dt;

        // Player passes named NPC
        if (wasAhead && p.dist >= npc.dist) {
          p.overtakes += 1;
          soundEngine.playOvertake();
          showToast(`Passed ${npc.name}!`, 'primary');
        }
      });

      // Traffic movement & overtaking
      const h = canvas.clientHeight;
      sim.traffic.forEach((t) => {
        t.relY += (p.speed - t.speed) * 1.9 * dt;

        if (!t.passed && t.relY > 56) {
          t.passed = true;
          p.overtakes += 1;
          soundEngine.playOvertake();
          showToast('+1 Overtake!', 'secondary');
        }

        // Collision check
        if (Math.abs(t.relY) < 48 && Math.abs(t.xRatio - p.xRatio) < 0.11) {
          p.bumpTimer = 0.45;
          t.relY -= 60;
          soundEngine.playBump();
          showToast('Traffic Bump!', 'secondary');
        }

        // Recycle traffic car ahead
        if (t.relY > h * 0.45) {
          t.relY = -h * 0.85 - Math.random() * 180;
          t.lane = Math.floor(Math.random() * LANES);
          t.xRatio = laneToXRatio(t.lane);
          t.passed = false;
        }
      });

      const standings = buildStandings();
      const playerRank = standings.findIndex((s) => s.isPlayer) + 1;
      const leadingNpcDist = Math.max(...sim.npcs.map((n) => n.dist));

      // Sync React HUD ~15fps
      hudSyncAccum += dt;
      if (hudSyncAccum >= 0.065 || p.dist >= RACE_DISTANCE || leadingNpcDist >= RACE_DISTANCE) {
        hudSyncAccum = 0;
        const clampedDist = Math.min(RACE_DISTANCE, Math.round(p.dist));
        setHud({
          positionLabel: formatOrdinal(playerRank),
          overtakes: p.overtakes,
          speed: Math.round(p.speed),
          cruiseTarget: p.cruiseSpeed,
          distance: clampedDist,
          progressPct: Math.min(100, Math.round((p.dist / RACE_DISTANCE) * 100)),
          quizTimerLabel,
          nitroActive: p.nitroTimer > 0,
          quizCorrect: sim.quizCorrect,
          quizTotal: sim.quizTotal,
          standings,
        });
      }

      // Finish check
      if (p.dist >= RACE_DISTANCE || leadingNpcDist >= RACE_DISTANCE) {
        sim.finished = true;
        const winnerEntry = standings[0];
        const isPlayerWinner = winnerEntry.isPlayer;
        soundEngine.playFinish(isPlayerWinner);
        onFinishRace({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          driver: config.driverName,
          color: config.carColor,
          cpuTier: config.cpuTier,
          cpuLabel: cpuPreset.label,
          winner: winnerEntry.name,
          isPlayerWinner,
          playerRank,
          overtakes: p.overtakes,
          timeSeconds: Number(sim.elapsedSeconds.toFixed(1)),
          topSpeed: Math.round(p.maxReached),
          quizCorrect: sim.quizCorrect,
          quizTotal: sim.quizTotal,
          playerDist: p.dist,
          cpuDist: leadingNpcDist,
          standings,
          timestamp: Date.now(),
        });
      }
    };

    const render = () => {
      const sim = simRef.current;
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      const roadLeft = w * 0.08;
      const roadW = w * 0.84;

      // Coastal grass shoulders
      ctx.fillStyle = '#86EFAC';
      ctx.fillRect(0, 0, w, h);

      // Asphalt road
      ctx.fillStyle = '#2C3134';
      ctx.fillRect(roadLeft, 0, roadW, h);

      // Curbs
      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(roadLeft, 0, 6, h);
      ctx.fillRect(roadLeft + roadW - 6, 0, 6, h);

      // Dashed lane dividers
      ctx.fillStyle = '#F8FAFC';
      for (let lane = 1; lane < LANES; lane++) {
        const lx = roadLeft + (roadW / LANES) * lane;
        for (let y = -64 + sim.scrollOffset; y < h; y += 64) {
          ctx.fillRect(lx - 2, y, 4, 34);
        }
      }

      const playerY = h * 0.68;

      // Approaching checkered finish line in final 45m
      const distRemaining = RACE_DISTANCE - sim.player.dist;
      if (distRemaining < 45) {
        const finishY = playerY - distRemaining * 14;
        if (finishY > -30 && finishY < h + 30) {
          const sq = 12;
          const cols = Math.ceil(roadW / sq);
          for (let r = 0; r < 2; r++) {
            for (let c = 0; c < cols; c++) {
              ctx.fillStyle = (r + c) % 2 === 0 ? '#FFFFFF' : '#0F172A';
              const drawW = Math.min(sq, roadLeft + roadW - (roadLeft + c * sq));
              if (drawW > 0) {
                ctx.fillRect(roadLeft + c * sq, finishY + r * sq, drawW, sq);
              }
            }
          }
        }
      }

      // Traffic cars
      sim.traffic.forEach((t) => {
        drawCar(w * t.xRatio, playerY + t.relY, 34, 58, t.color, null, null, null, false, false);
      });

      // Named NPC rivals (Maya Beginner, Shubh Pro, Shivang Proest)
      sim.npcs.forEach((npc) => {
        const relY = (sim.player.dist - npc.dist) * 14;
        if (relY > -h && relY < h) {
          drawCar(
            w * npc.xRatio,
            playerY + relY,
            38,
            64,
            npc.color,
            '#FFFFFF',
            npc.shortName,
            npc.rank,
            false,
            false
          );
        }
      });

      // Player car
      drawCar(
        w * sim.player.xRatio,
        playerY,
        38,
        64,
        config.carColor,
        '#FFFFFF',
        config.driverName,
        null,
        true,
        sim.player.nitroTimer > 0
      );
    };

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      update(dt);
      render();
      rafId = requestAnimationFrame(loop);
    };

    render();
    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      window.removeEventListener('resize', resizeCanvas);
      if (toastTimeoutRef.current !== null) {
        window.clearTimeout(toastTimeoutRef.current);
      }
    };
  }, [config.carColor, config.cpuTier, config.driverName, cpuPreset.label, cpuPreset.speedMultiplier, onFinishRace, showToast]);

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    touchStartXRef.current = e.clientX;
  };

  const handleCanvasPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (touchStartXRef.current === null) return;
    const dx = e.clientX - touchStartXRef.current;
    touchStartXRef.current = null;
    if (Math.abs(dx) > 24) {
      steer(dx < 0 ? -1 : 1);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    steer(clickX < rect.width / 2 ? -1 : 1);
  };

  return (
    <div className="min-h-screen w-full max-w-lg lg:max-w-5xl mx-auto px-gutter-md py-gutter-md flex items-stretch justify-center gap-gutter-lg">
      {/* Primary Stitch Live Track Column */}
      <div className="w-full max-w-lg flex flex-col gap-gutter-sm justify-between min-h-[calc(100dvh-2rem)]">
        {/* Game Title & Developer Credit */}
        <div className="flex items-center justify-between gap-gutter-sm px-gutter-xs">
          <span className="font-headline text-title-md text-light-on-surface whitespace-nowrap">
            Car Racing Game
          </span>
          <div className="flex items-center gap-2 shrink-0">
            <span className="font-label text-label-sm text-light-on-surface-variant whitespace-nowrap">
              by Shivang Singh Chauhan
            </span>
            <button
              type="button"
              onClick={onToggleSound}
              aria-label={soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
              className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-light-surface-container-lowest text-light-on-surface-variant border border-light-outline-variant hover:bg-light-surface-container transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
            >
              <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                {soundEnabled ? 'volume_up' : 'volume_off'}
              </span>
            </button>
          </div>
        </div>

        {/* Top Telemetry HUD */}
        <header className="rounded-lg bg-light-surface-container-lowest p-gutter-sm shadow-sm border border-light-outline-variant flex flex-col gap-gutter-xs">
          <div className="flex items-center justify-between gap-gutter-xs">
            <div className="flex items-center gap-gutter-sm min-w-0">
              <span
                role="status"
                className="inline-flex items-center px-2.5 py-1 rounded-full bg-light-secondary text-light-on-secondary shrink-0 tabular-nums"
              >
                <span className="font-label text-label-sm">{hud.positionLabel}</span>
              </span>
              <div className="flex flex-col min-w-0">
                <span className="font-title text-title-md text-light-on-surface truncate">
                  {config.driverName}
                </span>
                <span className="font-label text-label-sm text-light-on-surface-variant truncate">
                  vs Maya Beginner · Shubh Pro · Shivang Proest
                </span>
              </div>
            </div>

            <div className="flex items-center gap-gutter-sm shrink-0">
              <div className="flex flex-col items-end">
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  Overtakes
                </span>
                <span className="font-mono text-mono-md text-light-on-surface tabular-nums">
                  {hud.overtakes}
                </span>
              </div>

              <div className="flex flex-col items-end">
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  Speed
                </span>
                <span className="font-mono text-mono-md text-light-primary tabular-nums">
                  {hud.speed} km/h
                </span>
              </div>

              <button
                type="button"
                onClick={togglePause}
                aria-label={paused ? 'Resume race' : 'Pause race'}
                className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-surface-container-low text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container active:scale-95 transition-transform duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  {paused ? 'play_arrow' : 'pause'}
                </span>
              </button>
            </div>
          </div>

          {/* Distance Progress & Nitro Quiz Timer */}
          <div className="flex items-center gap-gutter-sm">
            <div className="flex-1 h-2 rounded-full bg-light-surface-container overflow-hidden">
              <div
                className="h-full rounded-full bg-light-primary transition-all duration-state-change"
                style={{ width: `${hud.progressPct}%` }}
              />
            </div>
            <span className="font-mono text-mono-sm text-light-primary tabular-nums shrink-0">
              {hud.quizTimerLabel}
            </span>
            <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums shrink-0">
              {hud.distance}/{RACE_DISTANCE}m
            </span>
          </div>
        </header>

        {/* Center 3-Lane Top-Down Race Track */}
        <main className="relative flex-1 flex items-center justify-center min-h-0">
          <div
            ref={containerRef}
            className="relative w-full h-full min-h-[380px] rounded-lg overflow-hidden shadow-md border border-light-outline-variant bg-light-inverse-surface flex items-center justify-center"
          >
            <canvas
              ref={canvasRef}
              onPointerDown={handleCanvasPointerDown}
              onPointerUp={handleCanvasPointerUp}
              className="w-full h-full block touch-pan-y cursor-pointer"
            />

            {/* Status Callout Pill (Overtake / Nitro / Penalty) */}
            {toast && (
              <div
                className={`absolute top-3 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full shadow-md pointer-events-none whitespace-nowrap ${
                  toast.tone === 'primary'
                    ? 'bg-light-primary text-light-on-primary'
                    : 'bg-light-secondary text-light-on-secondary'
                }`}
              >
                <span className="font-label text-label-sm">{toast.message}</span>
              </div>
            )}

            {/* 10-Second Nitro Math Quiz Overlay (Non-blocking bottom banner) */}
            {activeQuiz && !paused && (
              <div className="absolute bottom-3 left-3 right-3 rounded-lg bg-light-surface-container-lowest/95 p-gutter-sm shadow-md border border-light-outline-variant flex flex-col gap-gutter-xs">
                <div className="flex items-center justify-between gap-gutter-xs">
                  <span className="inline-flex items-center gap-gutter-xs font-label text-label-sm text-light-primary">
                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                      bolt
                    </span>
                    <span>Free Nitro Boost Quiz</span>
                  </span>
                  <span className="font-mono text-mono-md text-light-on-surface tabular-nums">
                    {activeQuiz.question}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-gutter-xs">
                  {activeQuiz.options.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => answerQuiz(opt)}
                      className="py-2 rounded-full bg-light-primary text-light-on-primary font-mono text-mono-md tabular-nums hover:bg-light-primary-container active:scale-95 transition-transform duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Pause Overlay */}
            {paused && (
              <div className="absolute inset-0 bg-light-scrim/60 flex items-center justify-center p-gutter-lg">
                <article className="rounded-lg bg-light-surface-container-lowest p-gutter-lg shadow-md flex flex-col items-center text-center gap-gutter-md w-full max-w-xs">
                  <h2 className="font-headline text-headline-md text-light-on-surface">
                    Race Paused
                  </h2>
                  <p className="font-body text-body-md text-light-on-surface-variant">
                    Catch your breath or jump back onto the coastal track.
                  </p>
                  <div className="flex items-center gap-gutter-sm w-full">
                    <button
                      type="button"
                      onClick={togglePause}
                      className="flex-1 inline-flex items-center justify-center px-gutter-md py-2.5 rounded-full bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
                    >
                      <span>Resume</span>
                    </button>
                    <button
                      type="button"
                      onClick={onExitToGrid}
                      className="flex-1 inline-flex items-center justify-center px-gutter-md py-2.5 rounded-full bg-light-surface-container-low text-light-on-surface border border-light-outline-variant font-label text-label-lg hover:bg-light-surface-container transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
                    >
                      <span>Exit</span>
                    </button>
                  </div>
                </article>
              </div>
            )}
          </div>
        </main>

        {/* Bottom Tactile Speed & Steering Dock */}
        <footer className="flex flex-col gap-gutter-sm pt-gutter-xs">
          {/* Speed Decrease / Increase Controls */}
          <div className="grid grid-cols-2 gap-gutter-md">
            <button
              type="button"
              onClick={() => changeSpeed(-SPEED_STEP)}
              aria-label="Decrease speed"
              className="inline-flex items-center justify-center gap-gutter-sm py-2.5 px-gutter-md rounded-full bg-light-surface-container-low text-light-on-surface border border-light-outline-variant shadow-sm hover:bg-light-surface-container active:scale-95 active:bg-light-secondary active:text-light-on-secondary transition-transform duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                remove
              </span>
              <span className="font-label text-label-lg">Speed −</span>
            </button>

            <button
              type="button"
              onClick={() => changeSpeed(SPEED_STEP)}
              aria-label="Increase speed"
              className="inline-flex items-center justify-center gap-gutter-sm py-2.5 px-gutter-md rounded-full bg-light-surface-container-low text-light-primary border border-light-outline-variant shadow-sm hover:bg-light-surface-container active:scale-95 active:bg-light-primary active:text-light-on-primary transition-transform duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                add
              </span>
              <span className="font-label text-label-lg">Speed +</span>
            </button>
          </div>

          {/* Left / Right Steering Controls */}
          <div className="grid grid-cols-2 gap-gutter-md">
            <button
              type="button"
              onClick={() => steer(-1)}
              className="inline-flex items-center justify-center gap-gutter-sm py-3 px-gutter-lg rounded-full bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant shadow-sm hover:bg-light-surface-container active:scale-95 active:bg-light-primary active:text-light-on-primary transition-transform duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
                arrow_back
              </span>
              <span className="font-headline text-title-lg">Left</span>
            </button>

            <button
              type="button"
              onClick={() => steer(1)}
              className="inline-flex items-center justify-center gap-gutter-sm py-3 px-gutter-lg rounded-full bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant shadow-sm hover:bg-light-surface-container active:scale-95 active:bg-light-primary active:text-light-on-primary transition-transform duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary whitespace-nowrap"
            >
              <span className="font-headline text-title-lg">Right</span>
              <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
                arrow_forward
              </span>
            </button>
          </div>
        </footer>
      </div>

      {/* Desktop Companion Telemetry Panel */}
      <aside className="hidden lg:flex flex-col gap-gutter-md w-72 shrink-0 justify-center">
        <section className="rounded-lg bg-light-surface-container-lowest p-gutter-md shadow-sm border border-light-outline-variant flex flex-col gap-gutter-sm">
          <h2 className="font-headline text-title-md text-light-on-surface">
            Live Standings
          </h2>

          <div className="flex flex-col gap-3">
            {hud.standings.map((entry, idx) => (
              <div key={entry.id} className="flex flex-col gap-1">
                <div className="flex items-center justify-between text-label-sm font-label gap-2">
                  <span className="text-light-on-surface truncate">
                    {formatOrdinal(idx + 1)} · {entry.name}
                  </span>
                  <span
                    className={`font-mono tabular-nums shrink-0 ${
                      entry.isPlayer ? 'text-light-primary' : 'text-light-on-surface-variant'
                    }`}
                  >
                    {Math.min(RACE_DISTANCE, Math.round(entry.distance))}m
                  </span>
                </div>
                <div className="h-2 rounded-full bg-light-surface-container overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-state-change"
                    style={{
                      width: `${Math.min(100, Math.round((entry.distance / RACE_DISTANCE) * 100))}%`,
                      backgroundColor: entry.color,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="pt-2 border-t border-light-outline-variant/60 flex items-center justify-between">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Cruise Target
            </span>
            <span className="font-mono text-mono-sm text-light-on-surface tabular-nums">
              {hud.cruiseTarget} km/h
            </span>
          </div>

          <div className="flex items-center justify-between">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Nitro Boost
            </span>
            <span
              className={`font-mono text-mono-sm tabular-nums ${
                hud.nitroActive ? 'text-light-primary' : 'text-light-on-surface'
              }`}
            >
              {hud.nitroActive ? 'Active · 245+ km/h' : hud.quizTimerLabel}
            </span>
          </div>

          <div className="flex items-center justify-between">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Quiz Score
            </span>
            <span className="font-mono text-mono-sm text-light-on-surface tabular-nums">
              {hud.quizCorrect}/{hud.quizTotal}
            </span>
          </div>
        </section>

        <section className="rounded-lg bg-light-surface-container-lowest p-gutter-md shadow-sm border border-light-outline-variant flex flex-col gap-2">
          <h2 className="font-headline text-title-md text-light-on-surface">
            Keyboard Controls
          </h2>
          <div className="flex items-center justify-between font-body text-body-md text-light-on-surface-variant">
            <span>Change Lane</span>
            <span className="font-mono text-mono-sm text-light-on-surface">← → or A D</span>
          </div>
          <div className="flex items-center justify-between font-body text-body-md text-light-on-surface-variant">
            <span>Speed + / −</span>
            <span className="font-mono text-mono-sm text-light-on-surface">↑ ↓ or W S</span>
          </div>
          <div className="flex items-center justify-between font-body text-body-md text-light-on-surface-variant">
            <span>Answer Quiz</span>
            <span className="font-mono text-mono-sm text-light-on-surface">1 / 2 / 3</span>
          </div>
          <div className="flex items-center justify-between font-body text-body-md text-light-on-surface-variant">
            <span>Pause Race</span>
            <span className="font-mono text-mono-sm text-light-on-surface">Space</span>
          </div>
        </section>
      </aside>
    </div>
  );
};
