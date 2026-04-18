/* ================================================================
   FrozenLake Local Training Simulation Engine
   ================================================================ */

// FrozenLake environment simulator
function createFrozenLakeEnv(gridSize, slippery) {
  const size = gridSize === "4x4" ? 4 : 8;
  const total = size * size;
  const holes = new Set(HOLE_MAP[gridSize]);
  const goal = total - 1;

  function step(state, action) {
    let actualAction = action;
    if (slippery) {
      const r = Math.random();
      if (r < 1/3) actualAction = action;
      else if (r < 2/3) actualAction = (action + 1) % 4;
      else actualAction = (action + 3) % 4;
    }
    const row = Math.floor(state / size);
    const col = state % size;
    let nr = row, nc = col;
    if (actualAction === 0) nc = Math.max(0, col - 1);
    else if (actualAction === 1) nr = Math.min(size - 1, row + 1);
    else if (actualAction === 2) nc = Math.min(size - 1, col + 1);
    else if (actualAction === 3) nr = Math.max(0, row - 1);
    const ns = nr * size + nc;
    if (holes.has(ns)) return { ns, reward: 0, done: true, win: false };
    if (ns === goal) return { ns, reward: 1, done: true, win: true };
    return { ns, reward: 0, done: false, win: false };
  }
  return { size, total, holes, goal, step };
}

// PBRS potential function (same as backend API)
function calcPotential(state, env, knownHoles, wHedef, wDelik) {
  const row = Math.floor(state / env.size);
  const col = state % env.size;
  const goalRow = env.size - 1, goalCol = env.size - 1;
  const maxDist = (env.size - 1) * 2;
  const distGoal = Math.abs(row - goalRow) + Math.abs(col - goalCol);
  let pot = wHedef * (maxDist - distGoal);
  if (knownHoles.length > 0) {
    let minHoleDist = Infinity;
    for (const h of knownHoles) {
      const hr = Math.floor(h / env.size), hc = h % env.size;
      const d = Math.abs(row - hr) + Math.abs(col - hc);
      if (d < minHoleDist) minHoleDist = d;
    }
    pot += wDelik * minHoleDist;
  }
  return pot;
}

// Run a single episode with PBRS, return { path, win, timeout }
function runEpisode(env, qTable, epsilon, wHedef, wDelik) {
  let state = 0;
  const path = [0];
  let done = false, win = false, steps = 0;
  const maxSteps = env.total * 4;
  const gamma = 0.99;
  const knownHoles = [...env.holes]; // all holes known

  while (!done && steps < maxSteps) {
    let action;
    if (Math.random() < epsilon) {
      action = Math.floor(Math.random() * 4);
    } else {
      const row = qTable[state];
      action = row.indexOf(Math.max(...row));
    }
    const r = env.step(state, action);

    // PBRS shaped reward
    const phiOld = calcPotential(state, env, knownHoles, wHedef, wDelik);
    const phiNew = r.done ? 0 : calcPotential(r.ns, env, knownHoles, wHedef, wDelik);
    const shapedReward = r.reward + (gamma * phiNew - phiOld);

    // Q-update with shaped reward
    const maxNext = r.done ? 0 : Math.max(...qTable[r.ns]);
    qTable[state][action] += 0.1 * (shapedReward + gamma * maxNext - qTable[state][action]);
    state = r.ns;
    done = r.done;
    win = r.win;
    path.push(state);
    steps++;
  }
  return { path, win, timeout: !done };
}

// Training Panel Component
function TrainingPanel({ progress, onStop }) {
  if (!progress) return null;
  const pct = Math.round((progress.episode / progress.total) * 100);
  const successRate = progress.episode > 0
    ? Math.round((progress.wins / progress.episode) * 100) : 0;

  return React.createElement("div", { className: "training-panel" },
    React.createElement("div", { className: "training-panel-header" },
      React.createElement("div", { className: "training-panel-title" },
        React.createElement("span", { className: "pulse-dot" }),
        "🧠 Live Training"
      ),
      React.createElement("button", { className: "training-stop-btn", onClick: onStop }, "⏹ Stop")
    ),
    // Progress bar
    React.createElement("div", { className: "training-progress-bar" },
      React.createElement("div", { className: "training-progress-fill", style: { width: pct + "%" } })
    ),
    // Stats
    React.createElement("div", { className: "training-stats" },
      React.createElement("div", { className: "training-stat" },
        React.createElement("div", { className: "training-stat-value text-blue" }, progress.episode + "/" + progress.total),
        React.createElement("div", { className: "training-stat-label" }, "Episode")
      ),
      React.createElement("div", { className: "training-stat" },
        React.createElement("div", { className: "training-stat-value text-green" }, progress.wins),
        React.createElement("div", { className: "training-stat-label" }, "Wins")
      ),
      React.createElement("div", { className: "training-stat" },
        React.createElement("div", { className: "training-stat-value text-red" }, progress.fails),
        React.createElement("div", { className: "training-stat-label" }, "Fails")
      ),
      React.createElement("div", { className: "training-stat" },
        React.createElement("div", { className: "training-stat-value text-amber" }, "ε " + progress.epsilon.toFixed(3)),
        React.createElement("div", { className: "training-stat-label" }, "Explore")
      )
    ),
    // Log
    progress.log.length > 0 && React.createElement("div", { className: "training-log" },
      progress.log.map(function(e, i) {
        return React.createElement("div", {
          key: i,
          className: "training-log-entry " + (e.win ? "success" : e.timeout ? "timeout" : "fail")
        },
          React.createElement("span", { className: "log-episode" }, "Ep " + e.ep),
          React.createElement("span", { className: "log-icon" }, e.win ? "✅" : e.timeout ? "⏱️" : "❌"),
          React.createElement("span", null, e.win ? "Goal reached!" : e.timeout ? "Timeout" : "Fell in hole"),
          React.createElement("span", { className: "log-path" }, e.steps + " steps")
        );
      })
    )
  );
}
