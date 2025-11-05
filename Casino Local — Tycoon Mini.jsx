import React, { useEffect, useMemo, useRef, useState } from "react";

const LOCAL_STORAGE_KEY = "casino-local-tycoon-mini-state";
const SCOREBOARD_KEY = "casino-local-tycoon-mini-scoreboard";
const OBJECTIVES = [
  { id: "starter", description: "Gana 100 fichas en total", target: 100 },
  { id: "lucky", description: "Activa Suerte+ 3 veces", target: 3 },
  { id: "strategist", description: "Gana una mano de Blackjack con 21", target: 1 },
];
const FUTURE_GAMES = [
  { id: "roulette", label: "Ruleta", enabled: false },
  { id: "horses", label: "Caballos", enabled: false },
];
const DEFAULT_PLAYER = {
  coins: 500,
  loan: 0,
  loanTimer: 0,
  xp: 0,
  powerups: {
    luck: 0,
    cashback: 0,
  },
  objectives: OBJECTIVES.map((objective) => ({ ...objective, progress: 0, completed: false })),
};

const CARD_SUITS = ["♠", "♥", "♦", "♣"];
const CARD_VALUES = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];

const pastel = {
  background: "rgba(248, 248, 255, 0.85)",
  panel: "rgba(255, 255, 255, 0.65)",
  accent: "#8f77f7",
  accentSoft: "#c7bbff",
  text: "#2d2252",
  success: "#58c4b6",
  danger: "#ff7f9c",
  warning: "#ffd166",
};

function loadState() {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return DEFAULT_PLAYER;
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_PLAYER,
      ...parsed,
      powerups: { ...DEFAULT_PLAYER.powerups, ...parsed.powerups },
      objectives: mergeObjectives(parsed.objectives),
    };
  } catch (error) {
    console.warn("No se pudo leer el estado guardado", error);
    return DEFAULT_PLAYER;
  }
}

function mergeObjectives(savedObjectives) {
  const byId = new Map((savedObjectives || []).map((o) => [o.id, o]));
  return OBJECTIVES.map((objective) => {
    const existing = byId.get(objective.id);
    if (!existing) {
      return { ...objective, progress: 0, completed: false };
    }
    return {
      ...objective,
      progress: Math.min(objective.target, existing.progress || 0),
      completed: Boolean(existing.completed && existing.progress >= objective.target),
    };
  });
}

function saveState(state) {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(state));
  } catch (error) {
    console.warn("No se pudo guardar el estado", error);
  }
}

function loadScoreboard() {
  try {
    const raw = localStorage.getItem(SCOREBOARD_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed;
  } catch (error) {
    console.warn("No se pudo leer el scoreboard", error);
    return [];
  }
}

function saveScoreboard(entries) {
  try {
    localStorage.setItem(SCOREBOARD_KEY, JSON.stringify(entries));
  } catch (error) {
    console.warn("No se pudo guardar el scoreboard", error);
  }
}

function createDeck() {
  const deck = [];
  CARD_SUITS.forEach((suit) => {
    CARD_VALUES.forEach((value) => {
      deck.push({ suit, value });
    });
  });
  return shuffle(deck);
}

function shuffle(array) {
  const cloned = [...array];
  for (let i = cloned.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [cloned[i], cloned[j]] = [cloned[j], cloned[i]];
  }
  return cloned;
}

function getCardValue(card, currentTotal) {
  if (!card) return 0;
  if (card.value === "A") {
    return currentTotal + 11 > 21 ? 1 : 11;
  }
  if (["K", "Q", "J"].includes(card.value)) {
    return 10;
  }
  return Number(card.value);
}

function calculateHandValue(hand) {
  let total = 0;
  let aces = 0;
  hand.forEach((card) => {
    if (card.value === "A") {
      aces += 1;
      total += 11;
    } else if (["K", "Q", "J"].includes(card.value)) {
      total += 10;
    } else {
      total += Number(card.value);
    }
  });
  while (total > 21 && aces > 0) {
    total -= 10;
    aces -= 1;
  }
  return total;
}

function drawCards(deck, count = 1) {
  const drawn = deck.slice(0, count);
  const nextDeck = deck.slice(count);
  return { drawn, nextDeck };
}

function usePhaserBackground(containerRef) {
  useEffect(() => {
    let phaser;
    let game;
    let animationTimer;
    let swirlRadius = 70;
    const spawnParticles = (scene) => {
      const particles = scene.add.particles(0, 0, "spark", {
        speed: 30,
        lifespan: 4000,
        scale: { start: 0.8, end: 0 },
        blendMode: "ADD",
      });
      animationTimer = scene.time.addEvent({
        delay: 90,
        loop: true,
        callback: () => {
          const angle = Math.random() * Math.PI * 2;
          swirlRadius = (swirlRadius + 7) % 140;
          particles.emitParticleAt(240 + Math.cos(angle) * swirlRadius, 135 + Math.sin(angle) * swirlRadius);
        },
      });
    };

    import("phaser")
      .then((module) => {
        phaser = module.default || module;
        const config = {
          type: phaser.AUTO,
          width: 480,
          height: 270,
          transparent: true,
          parent: containerRef.current,
          scene: {
            preload() {
              this.load.image("spark", "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAYAAACNMs+9AAAAKElEQVQoU2NkYGBg+M8ABYwMjIwMDP4zEJiB4T8KqhmEcsEYoYAAGb7D80zS7M8AAAAAElFTkSuQmCC");
            },
            create() {
              this.add.rectangle(240, 135, 480, 270, 0xffffff, 0.05).setBlendMode(phaser.BlendModes.SCREEN);
              spawnParticles(this);
            },
            update() {},
          },
        };
        game = new phaser.Game(config);
      })
      .catch((error) => {
        console.warn("No se pudo inicializar Phaser", error);
      });

    return () => {
      if (animationTimer) {
        animationTimer.destroy();
      }
      if (game) {
        game.destroy(true);
      }
    };
  }, [containerRef]);
}

function miniuid(value, length = 6) {
  return `${value}-${Math.random().toString(16).slice(2, 2 + length)}`;
}

function formatCoins(value) {
  return value.toLocaleString("es-MX", { minimumFractionDigits: 0 });
}

function formatPercent(value) {
  return `${Math.round(value * 100)}%`;
}

function applyLuckModifier(baseChance, luckStacks) {
  return Math.min(0.95, baseChance + luckStacks * 0.05);
}

function calculateCashback(amount, stacks) {
  if (!stacks) return 0;
  return Math.floor(amount * 0.1 * stacks);
}

function getObjectiveSummary(objectives) {
  return objectives.map((o) => `${o.description}: ${o.progress}/${o.target}${o.completed ? " ✅" : ""}`).join(" | ");
}

function registerConsoleTests(state) {
  console.groupCollapsed("Casino Local — Tycoon Mini :: Tests");
  console.assert(state.coins >= 0, "Las monedas nunca deberían ser negativas");
  console.assert(state.objectives.length === OBJECTIVES.length, "Los objetivos activos son los definidos");
  const totalProgress = state.objectives.reduce((acc, item) => acc + item.progress, 0);
  console.assert(Number.isFinite(totalProgress), "El progreso acumulado es numérico");
  console.assert(typeof state.powerups.luck === "number", "Suerte+ debe ser numérico");
  console.assert(typeof state.powerups.cashback === "number", "Cashback debe ser numérico");
  console.groupEnd();
}

const chipStyles = {
  base: {
    background: "linear-gradient(135deg, rgba(255,255,255,0.7), rgba(255,255,255,0.2))",
    boxShadow: "0 4px 20px rgba(143, 119, 247, 0.25)",
    borderRadius: "18px",
    border: "1px solid rgba(255, 255, 255, 0.4)",
    padding: "18px",
    color: pastel.text,
    backdropFilter: "blur(12px)",
    WebkitBackdropFilter: "blur(12px)",
    transition: "transform 0.3s ease, box-shadow 0.3s ease",
  },
  interactive: {
    cursor: "pointer",
  },
};

const buttonClasses = {
  primary: {
    background: `linear-gradient(135deg, ${pastel.accent}, ${pastel.accentSoft})`,
    color: "white",
  },
  secondary: {
    background: `linear-gradient(135deg, rgba(255,255,255,0.7), rgba(255,255,255,0.3))`,
    color: pastel.text,
  },
};

function ActionButton({ label, onClick, tone = "primary", disabled, subtle }) {
  const styles = {
    ...chipStyles.base,
    ...(tone === "secondary" ? buttonClasses.secondary : buttonClasses.primary),
    opacity: disabled ? 0.6 : 1,
    pointerEvents: disabled ? "none" : "auto",
    fontWeight: 600,
    fontSize: "0.9rem",
    padding: "12px 20px",
    textAlign: "center",
    borderRadius: "14px",
    ...(subtle ? { boxShadow: "none" } : {}),
  };
  return (
    <button type="button" style={styles} onClick={onClick} disabled={disabled}>
      {label}
    </button>
  );
}

function InlineStat({ label, value, hint, tone }) {
  return (
    <div style={{ ...chipStyles.base, display: "flex", flexDirection: "column", gap: "4px", minWidth: "160px" }}>
      <span style={{ fontSize: "0.8rem", color: pastel.text, opacity: 0.7 }}>{label}</span>
      <span style={{ fontSize: "1.2rem", fontWeight: 700, color: tone ? pastel[tone] : pastel.text }}>{value}</span>
      {hint ? <span style={{ fontSize: "0.75rem", opacity: 0.6 }}>{hint}</span> : null}
    </div>
  );
}

function SegmentedTabs({ activeTab, onChange, options }) {
  return (
    <div style={{ display: "flex", gap: "8px", background: "rgba(255, 255, 255, 0.3)", padding: "6px", borderRadius: "14px" }}>
      {options.map((option) => (
        <button
          type="button"
          key={option.id}
          onClick={() => onChange(option.id)}
          style={{
            flex: 1,
            border: "none",
            borderRadius: "10px",
            padding: "10px 14px",
            background: activeTab === option.id ? `linear-gradient(135deg, ${pastel.accent}, ${pastel.accentSoft})` : "transparent",
            color: activeTab === option.id ? "white" : pastel.text,
            boxShadow: activeTab === option.id ? "0 4px 18px rgba(143, 119, 247, 0.4)" : "none",
            fontWeight: 600,
            cursor: "pointer",
            transition: "all 0.25s ease",
          }}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

function Scoreboard({ entries }) {
  if (!entries.length) {
    return (
      <div style={{ ...chipStyles.base, textAlign: "center" }}>
        <h4 style={{ margin: 0 }}>Scoreboard vacío</h4>
        <p style={{ marginTop: "6px", opacity: 0.65 }}>Juega algunas rondas para registrar tu puntuación.</p>
      </div>
    );
  }
  return (
    <div style={{ display: "grid", gap: "12px" }}>
      {entries.map((entry) => (
        <div key={entry.id} style={{ ...chipStyles.base, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div>
            <div style={{ fontWeight: 700 }}>{entry.name}</div>
            <div style={{ fontSize: "0.8rem", opacity: 0.6 }}>{new Date(entry.createdAt).toLocaleString()}</div>
          </div>
          <div style={{ textAlign: "right" }}>
            <div style={{ fontWeight: 600 }}>{formatCoins(entry.score)} fichas</div>
            <div style={{ fontSize: "0.8rem", opacity: 0.6 }}>Multiplicador {entry.multiplier.toFixed(2)}x</div>
          </div>
        </div>
      ))}
    </div>
  );
}

function SlotsView({ canPlay, onSpin, bet, setBet, result, streak, powerups }) {
  const slotStyle = {
    display: "grid",
    gridTemplateColumns: "repeat(3, 1fr)",
    gap: "8px",
    marginTop: "12px",
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
      <div style={{ display: "flex", gap: "12px", alignItems: "center" }}>
        <InlineStat label="Apuesta" value={`${bet} fichas`} hint="Ajusta el valor antes de girar" />
        <input
          type="range"
          min={5}
          max={100}
          step={5}
          value={bet}
          onChange={(event) => setBet(Number(event.target.value))}
          style={{ flex: 1 }}
        />
      </div>
      <ActionButton label="🎰 Girar Slots" onClick={onSpin} disabled={!canPlay} />
      <div style={{ ...chipStyles.base }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <h3 style={{ margin: 0 }}>Resultado</h3>
          <span style={{ fontSize: "0.8rem", opacity: 0.65 }}>Racha actual: {streak}</span>
        </div>
        <div style={slotStyle}>
          {result.reels.map((symbol, index) => (
            <div
              key={`${symbol}-${index}`}
              style={{
                ...chipStyles.base,
                background: "rgba(255, 255, 255, 0.8)",
                borderRadius: "12px",
                padding: "20px",
                textAlign: "center",
                fontSize: "1.5rem",
                fontWeight: 700,
              }}
            >
              {symbol}
            </div>
          ))}
        </div>
        <div style={{ marginTop: "12px" }}>
          <p style={{ margin: 0, fontWeight: 600 }}>{result.message}</p>
          {result.payout ? <p style={{ margin: 0, color: pastel.success }}>Ganaste {result.payout} fichas</p> : null}
          {powerups.luck ? (
            <p style={{ margin: 0, fontSize: "0.75rem", opacity: 0.6 }}>Suerte+ activa x{powerups.luck}</p>
          ) : null}
          {powerups.cashback ? (
            <p style={{ margin: 0, fontSize: "0.75rem", opacity: 0.6 }}>Cashback activo x{powerups.cashback}</p>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function BlackjackView({ state, handlers }) {
  const { playerHand, dealerHand, status, bet, canDeal } = state;
  const { onDeal, onHit, onStand, onResetBet, onModifyBet } = handlers;
  const totalPlayer = calculateHandValue(playerHand);
  const totalDealer = calculateHandValue(dealerHand);
  const renderCard = (card, index) => (
    <div
      key={`${card.value}${card.suit}-${index}`}
      style={{
        ...chipStyles.base,
        borderRadius: "10px",
        width: "60px",
        height: "88px",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: "4px",
        fontSize: "1.1rem",
        background: "rgba(255, 255, 255, 0.9)",
      }}
    >
      <span>{card.value}</span>
      <span>{card.suit}</span>
    </div>
  );

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
      <div style={{ display: "flex", gap: "12px", alignItems: "center" }}>
        <InlineStat label="Apuesta" value={`${bet} fichas`} />
        <ActionButton label="-" tone="secondary" onClick={() => onModifyBet(-10)} subtle />
        <ActionButton label="+" tone="secondary" onClick={() => onModifyBet(10)} subtle />
        <ActionButton label="Reset" tone="secondary" onClick={onResetBet} subtle />
      </div>
      <div style={{ display: "flex", gap: "14px", flexWrap: "wrap" }}>
        <div style={{ flex: 1, minWidth: "220px" }}>
          <h3 style={{ marginBottom: "6px" }}>Mano del Dealer ({totalDealer})</h3>
          <div style={{ display: "flex", gap: "8px" }}>{dealerHand.map(renderCard)}</div>
        </div>
        <div style={{ flex: 1, minWidth: "220px" }}>
          <h3 style={{ marginBottom: "6px" }}>Tu Mano ({totalPlayer})</h3>
          <div style={{ display: "flex", gap: "8px" }}>{playerHand.map(renderCard)}</div>
        </div>
      </div>
      <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
        <ActionButton label="Repartir" onClick={onDeal} disabled={!canDeal} />
        <ActionButton label="Pedir" onClick={onHit} disabled={status !== "playing"} />
        <ActionButton label="Plantarse" onClick={onStand} disabled={status !== "playing"} />
      </div>
      {status !== "idle" ? (
        <div style={{ ...chipStyles.base }}>
          <strong>Estado:</strong> {status === "playing" ? "En juego" : status === "bust" ? "Te pasaste" : status}
        </div>
      ) : null}
    </div>
  );
}

function PowerupPanel({ powerups, onActivateLuck, onActivateCashback }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
      <h3 style={{ margin: 0 }}>Powerups</h3>
      <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
        <ActionButton
          label={`Suerte+ (${powerups.luck})`}
          tone="secondary"
          onClick={onActivateLuck}
          disabled={powerups.luck >= 3}
        />
        <ActionButton
          label={`Cashback (${powerups.cashback})`}
          tone="secondary"
          onClick={onActivateCashback}
          disabled={powerups.cashback >= 3}
        />
      </div>
      <p style={{ fontSize: "0.75rem", opacity: 0.7 }}>
        Suerte+ incrementa la probabilidad de ganar en Slots. Cashback devuelve parte de tus pérdidas.
      </p>
    </div>
  );
}

function LoanPanel({ loan, onTakeLoan, onRepayLoan, canRepay }) {
  return (
    <div style={{ ...chipStyles.base, display: "flex", flexDirection: "column", gap: "10px" }}>
      <h3 style={{ margin: 0 }}>Préstamos</h3>
      <p style={{ margin: 0 }}>Deuda actual: {formatCoins(loan)} fichas</p>
      <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
        <ActionButton label="Solicitar 200" tone="secondary" onClick={() => onTakeLoan(200)} />
        <ActionButton label="Solicitar 500" tone="secondary" onClick={() => onTakeLoan(500)} />
        <ActionButton label="Pagar 100" tone="secondary" onClick={() => onRepayLoan(100)} disabled={!canRepay} />
      </div>
      <p style={{ fontSize: "0.75rem", opacity: 0.7 }}>
        Los préstamos incrementan un 10% si no se pagan tras 10 turnos. Atiende tu deuda para evitar intereses.
      </p>
    </div>
  );
}

function ObjectivesPanel({ objectives }) {
  return (
    <div style={{ ...chipStyles.base }}>
      <h3 style={{ marginTop: 0 }}>Objetivos</h3>
      <ul style={{ margin: 0, paddingLeft: "20px" }}>
        {objectives.map((objective) => (
          <li key={objective.id} style={{ marginBottom: "6px" }}>
            <strong>{objective.description}</strong>
            <div style={{ fontSize: "0.8rem", opacity: 0.7 }}>
              {objective.progress}/{objective.target} {objective.completed ? "(Completado)" : null}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function FutureHooksPanel() {
  return (
    <div style={{ ...chipStyles.base }}>
      <h3 style={{ marginTop: 0 }}>Próximamente</h3>
      <p style={{ marginTop: 0, marginBottom: "8px" }}>
        Ya estamos preparando espacio para nuevos juegos. Mantente atento a futuras actualizaciones.
      </p>
      <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
        {FUTURE_GAMES.map((game) => (
          <span
            key={game.id}
            style={{
              ...chipStyles.base,
              background: "rgba(255,255,255,0.45)",
              borderRadius: "12px",
              padding: "8px 12px",
              fontSize: "0.85rem",
            }}
          >
            {game.label} {game.enabled ? "✅" : "(hook listo)"}
          </span>
        ))}
      </div>
    </div>
  );
}

function ScoreboardForm({ onSubmit }) {
  const [name, setName] = useState("");

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit(name || "Jugador");
        setName("");
      }}
      style={{ display: "flex", gap: "10px", alignItems: "center" }}
    >
      <input
        type="text"
        value={name}
        onChange={(event) => setName(event.target.value)}
        placeholder="Tu alias"
        style={{
          flex: 1,
          padding: "10px 12px",
          borderRadius: "12px",
          border: "1px solid rgba(143, 119, 247, 0.3)",
          background: "rgba(255, 255, 255, 0.6)",
        }}
      />
      <ActionButton label="Registrar" tone="secondary" onClick={() => onSubmit(name || "Jugador")} />
    </form>
  );
}

function CasinoLocalTycoonMini() {
  const backgroundRef = useRef(null);
  usePhaserBackground(backgroundRef);

  const [player, setPlayer] = useState(() => loadState());
  const [scoreboard, setScoreboard] = useState(() => loadScoreboard());
  const [activeTab, setActiveTab] = useState("slots");
  const [slotsResult, setSlotsResult] = useState({ reels: ["🍒", "🍋", "🔔"], payout: 0, message: "Listo para jugar" });
  const [slotsBet, setSlotsBet] = useState(25);
  const [slotsStreak, setSlotsStreak] = useState(0);
  const [deck, setDeck] = useState(() => createDeck());
  const [blackjackState, setBlackjackState] = useState({
    bet: 50,
    playerHand: [],
    dealerHand: [],
    status: "idle",
  });

  const canPlaySlots = useMemo(() => player.coins >= slotsBet, [player.coins, slotsBet]);

  useEffect(() => {
    saveState(player);
    registerConsoleTests(player);
  }, [player]);

  useEffect(() => {
    saveScoreboard(scoreboard);
  }, [scoreboard]);

  useEffect(() => {
    const summary = getObjectiveSummary(player.objectives);
    document.title = `Casino Local — ${formatCoins(player.coins)} fichas`; // mini UX improvement
    return () => {
      document.title = "Casino Local — Tycoon Mini";
      console.info("Objetivos actuales:", summary);
    };
  }, [player.coins, player.objectives]);

  useEffect(() => {
    if (player.loan > 0 && player.loanTimer > 0) {
      const timer = setTimeout(() => {
        setPlayer((prev) => {
          if (prev.loanTimer <= 1) {
            const increasedLoan = Math.round(prev.loan * 1.1);
            return { ...prev, loan: increasedLoan, loanTimer: 10 };
          }
          return { ...prev, loanTimer: prev.loanTimer - 1 };
        });
      }, 5000);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [player.loan, player.loanTimer]);

  useEffect(() => {
    FUTURE_GAMES.forEach((game) => {
      console.info(`Hook preparado para ${game.label}`);
    });
  }, []);

  const updateCoins = (delta, description) => {
    setPlayer((prev) => {
      const cashback = delta < 0 ? calculateCashback(Math.abs(delta), prev.powerups.cashback) : 0;
      const nextCoins = Math.max(0, prev.coins + delta + cashback);
      const xpGain = delta > 0 ? Math.floor(delta / 10) : 0;
      const updatedObjectives = prev.objectives.map((objective) => {
        if (objective.completed) return objective;
        if (objective.id === "starter" && delta > 0) {
          const progress = Math.min(objective.target, objective.progress + delta);
          return { ...objective, progress, completed: progress >= objective.target };
        }
        if (objective.id === "lucky" && description === "luck-activation") {
          const progress = Math.min(objective.target, objective.progress + 1);
          return { ...objective, progress, completed: progress >= objective.target };
        }
        if (objective.id === "strategist" && description === "blackjack-21") {
          return { ...objective, progress: objective.target, completed: true };
        }
        return objective;
      });
      return {
        ...prev,
        coins: nextCoins,
        xp: prev.xp + xpGain,
        objectives: updatedObjectives,
      };
    });
  };

  const addScore = (score) => {
    const entry = {
      id: miniuid(score),
      score,
      multiplier: 1 + player.powerups.luck * 0.1,
      name: "Jugador",
      createdAt: Date.now(),
    };
    setScoreboard((prev) => {
      const next = [entry, ...prev].slice(0, 10);
      if (window.SUPABASE?.logScore) {
        window.SUPABASE.logScore(entry).catch((error) => {
          console.warn("No se pudo registrar en Supabase", error);
        });
      }
      return next;
    });
  };

  const handleSlotsSpin = () => {
    if (!canPlaySlots) return;
    const symbols = ["🍒", "🍋", "🔔", "⭐", "💎", "7️⃣"];
    const reels = [0, 1, 2].map(() => symbols[Math.floor(Math.random() * symbols.length)]);
    const baseChance = 0.25;
    const winChance = applyLuckModifier(baseChance, player.powerups.luck);
    const win = Math.random() < winChance && new Set(reels).size === 1;
    const payout = win ? slotsBet * (2 + player.powerups.luck) : 0;
    updateCoins(payout - slotsBet, win ? "slots-win" : "slots-loss");
    setSlotsResult({
      reels,
      payout,
      message: win ? "¡Jackpot!" : "Nada esta vez...",
    });
    setSlotsStreak((prev) => (win ? prev + 1 : 0));
    if (win) {
      addScore(payout);
    }
  };

  const handleActivateLuck = () => {
    if (player.powerups.luck >= 3 || player.coins < 40) return;
    updateCoins(-40, "luck-activation");
    setPlayer((prev) => ({
      ...prev,
      powerups: {
        ...prev.powerups,
        luck: prev.powerups.luck + 1,
      },
    }));
  };

  const handleActivateCashback = () => {
    if (player.powerups.cashback >= 3 || player.coins < 30) return;
    updateCoins(-30, "cashback-activation");
    setPlayer((prev) => ({
      ...prev,
      powerups: {
        ...prev.powerups,
        cashback: prev.powerups.cashback + 1,
      },
    }));
  };

  const handleLoan = (amount) => {
    setPlayer((prev) => ({
      ...prev,
      coins: prev.coins + amount,
      loan: prev.loan + Math.floor(amount * 1.1),
      loanTimer: 10,
    }));
  };

  const handleRepayLoan = (amount) => {
    setPlayer((prev) => {
      if (prev.coins < amount || prev.loan <= 0) return prev;
      const payment = Math.min(amount, prev.loan);
      return {
        ...prev,
        coins: prev.coins - payment,
        loan: prev.loan - payment,
        loanTimer: prev.loan > payment ? prev.loanTimer : 0,
      };
    });
  };

  const resetBlackjack = (baseState = {}) => {
    setBlackjackState((prev) => ({
      ...prev,
      playerHand: [],
      dealerHand: [],
      status: "idle",
      ...baseState,
    }));
  };

  const ensureDeck = () => {
    setDeck((current) => {
      if (current.length < 10) {
        return createDeck();
      }
      return current;
    });
  };

  const handleBlackjackDeal = () => {
    if (player.coins < blackjackState.bet || blackjackState.status === "playing") return;
    ensureDeck();
    updateCoins(-blackjackState.bet, "blackjack-bet");
    setDeck((currentDeck) => {
      const { drawn: initialCards, nextDeck } = drawCards(currentDeck, 4);
      const playerHand = [initialCards[0], initialCards[2]];
      const dealerHand = [initialCards[1], initialCards[3]];
      const playerTotal = calculateHandValue(playerHand);
      const dealerTotal = calculateHandValue(dealerHand);
      let status = "playing";
      if (playerTotal === 21) {
        status = "blackjack";
        updateCoins(Math.floor(blackjackState.bet * 2.5), "blackjack-21");
        addScore(blackjackState.bet * 2);
      }
      setBlackjackState({ bet: blackjackState.bet, playerHand, dealerHand, status });
      return nextDeck;
    });
  };

  const handleBlackjackHit = () => {
    if (blackjackState.status !== "playing") return;
    ensureDeck();
    setDeck((currentDeck) => {
      const { drawn, nextDeck } = drawCards(currentDeck, 1);
      const newPlayerHand = [...blackjackState.playerHand, drawn[0]];
      const total = calculateHandValue(newPlayerHand);
      let status = total > 21 ? "bust" : "playing";
      if (status === "bust") {
        setBlackjackState((prev) => ({ ...prev, playerHand: newPlayerHand, status }));
      } else {
        setBlackjackState((prev) => ({ ...prev, playerHand: newPlayerHand }));
      }
      return nextDeck;
    });
  };

  const handleBlackjackStand = () => {
    if (blackjackState.status !== "playing") return;
    ensureDeck();
    setDeck((currentDeck) => {
      let dealerHand = [...blackjackState.dealerHand];
      let deckState = currentDeck;
      let dealerTotal = calculateHandValue(dealerHand);
      while (dealerTotal < 17) {
        const drawResult = drawCards(deckState, 1);
        dealerHand = [...dealerHand, drawResult.drawn[0]];
        deckState = drawResult.nextDeck;
        dealerTotal = calculateHandValue(dealerHand);
      }
      const playerTotal = calculateHandValue(blackjackState.playerHand);
      let status = "stand";
      if (dealerTotal > 21 || playerTotal > dealerTotal) {
        status = "win";
        updateCoins(blackjackState.bet * 2, "blackjack-win");
        addScore(blackjackState.bet * 2);
      } else if (playerTotal === dealerTotal) {
        status = "push";
        updateCoins(blackjackState.bet, "blackjack-push");
      }
      setBlackjackState((prev) => ({ ...prev, dealerHand, status }));
      return deckState;
    });
  };

  useEffect(() => {
    if (blackjackState.status === "bust") {
      const timer = setTimeout(() => resetBlackjack({ status: "idle" }), 1800);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [blackjackState.status]);

  const handleScoreboardSubmit = (name) => {
    const score = player.coins + player.xp * 5 - player.loan;
    const entry = {
      id: miniuid(name),
      name,
      score,
      multiplier: 1 + player.powerups.luck * 0.1,
      createdAt: Date.now(),
    };
    setScoreboard((prev) => {
      const next = [entry, ...prev].slice(0, 10);
      if (window.SUPABASE?.logScore) {
        window.SUPABASE.logScore(entry).catch((error) => console.warn("Supabase offline", error));
      }
      return next;
    });
  };

  const xpLevel = Math.floor(player.xp / 100) + 1;
  const xpProgress = (player.xp % 100) / 100;

  const blackjackHandlers = {
    onDeal: handleBlackjackDeal,
    onHit: handleBlackjackHit,
    onStand: handleBlackjackStand,
    onResetBet: () => setBlackjackState((prev) => ({ ...prev, bet: 50 })),
    onModifyBet: (delta) =>
      setBlackjackState((prev) => ({
        ...prev,
        bet: Math.max(10, Math.min(200, prev.bet + delta)),
      })),
  };

  const topStats = [
    { label: "Fichas", value: formatCoins(player.coins) },
    { label: "Nivel", value: `Lv ${xpLevel}`, hint: formatPercent(xpProgress), tone: "accent" },
    { label: "Deuda", value: `${formatCoins(player.loan)} fichas`, tone: player.loan ? "danger" : undefined },
  ];

  const tabOptions = [
    { id: "slots", label: "Slots" },
    { id: "blackjack", label: "Blackjack" },
    { id: "scoreboard", label: "Scoreboard" },
  ];

  return (
    <div
      style={{
        minHeight: "100vh",
        background: `radial-gradient(circle at top, ${pastel.accentSoft}, #fdfbff)` ,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "30px",
        color: pastel.text,
        fontFamily: "'Poppins', 'Segoe UI', sans-serif",
      }}
    >
      <div style={{ position: "absolute", inset: 0, overflow: "hidden", pointerEvents: "none" }}>
        <div ref={backgroundRef} />
      </div>
      <div
        style={{
          width: "min(940px, 100%)",
          zIndex: 2,
          display: "flex",
          flexDirection: "column",
          gap: "16px",
        }}
      >
        <header style={{ ...chipStyles.base, display: "flex", flexDirection: "column", gap: "12px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h1 style={{ margin: 0 }}>Casino Local — Tycoon Mini</h1>
            <span style={{ fontSize: "0.85rem", opacity: 0.7 }}>Hooks listos para Ruleta & Caballos</span>
          </div>
          <div style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}>
            {topStats.map((stat) => (
              <InlineStat key={stat.label} {...stat} />
            ))}
          </div>
        </header>
        <div style={{ ...chipStyles.base, display: "flex", flexDirection: "column", gap: "18px" }}>
          <SegmentedTabs activeTab={activeTab} onChange={setActiveTab} options={tabOptions} />
          {activeTab === "slots" ? (
            <SlotsView
              canPlay={canPlaySlots}
              onSpin={handleSlotsSpin}
              bet={slotsBet}
              setBet={setSlotsBet}
              result={slotsResult}
              streak={slotsStreak}
              powerups={player.powerups}
            />
          ) : null}
          {activeTab === "blackjack" ? (
            <BlackjackView
              state={{
                ...blackjackState,
                canDeal: player.coins >= blackjackState.bet && blackjackState.status !== "playing",
              }}
              handlers={blackjackHandlers}
            />
          ) : null}
          {activeTab === "scoreboard" ? (
            <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              <ScoreboardForm onSubmit={handleScoreboardSubmit} />
              <Scoreboard entries={scoreboard} />
            </div>
          ) : null}
        </div>
        <div style={{ display: "grid", gap: "16px", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))" }}>
          <PowerupPanel powerups={player.powerups} onActivateLuck={handleActivateLuck} onActivateCashback={handleActivateCashback} />
          <LoanPanel loan={player.loan} onTakeLoan={handleLoan} onRepayLoan={handleRepayLoan} canRepay={player.coins >= 100 && player.loan > 0} />
          <ObjectivesPanel objectives={player.objectives} />
          <FutureHooksPanel />
        </div>
      </div>
    </div>
  );
}

export default CasinoLocalTycoonMini;
