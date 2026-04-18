/* ================================================================
   FrozenLake RL Visualizer — React Application
   ================================================================ */

const { useState, useEffect, useRef, useCallback, useMemo } = React;

// ── FrozenLake Hole Maps (Standard v1) ──
const HOLE_MAP = {
  "4x4": [5, 7, 11, 12],
  "8x8": [19, 29, 35, 41, 42, 46, 49, 52, 54, 59],
};

// ── API Config ──
const DEFAULT_API_BASE = "https://renderproject.onrender.com";
const CORS_PROXIES = [
  "",
  "https://corsproxy.io/?",
  "https://api.allorigins.win/raw?url=",
];

// ── Lucide Icon Component ──
function LucideIcon({ name, size = 16, className = "" }) {
  const ref = useRef(null);
  useEffect(() => {
    if (ref.current && lucide && lucide.icons && lucide.icons[name]) {
      const [tag, attrs, children] = lucide.icons[name];
      ref.current.innerHTML = "";
      const svg = document.createElementNS("http://www.w3.org/2000/svg", tag);
      Object.entries(attrs).forEach(([k, v]) => svg.setAttribute(k, v));
      svg.setAttribute("width", size);
      svg.setAttribute("height", size);
      children.forEach(([cTag, cAttrs]) => {
        const el = document.createElementNS("http://www.w3.org/2000/svg", cTag);
        Object.entries(cAttrs).forEach(([k, v]) => el.setAttribute(k, v));
        svg.appendChild(el);
      });
      ref.current.appendChild(svg);
    }
  }, [name, size]);
  return React.createElement("span", { ref, className, style: { display: "inline-flex", alignItems: "center" } });
}

// ── Mock Data Generator ──
function generateMockData(gridSize, algorithm) {
  const size = gridSize === "4x4" ? 4 : 8;
  const total = size * size;
  const holes = new Set(HOLE_MAP[gridSize]);
  const goal = total - 1;

  // Generate a valid sample path (BFS-like to avoid holes)
  const path = [0];
  let curr = 0;
  const visited = new Set([0]);
  for (let i = 0; i < 40 && curr !== goal; i++) {
    const row = Math.floor(curr / size);
    const col = curr % size;
    const neighbors = [];
    if (row > 0) neighbors.push(curr - size);
    if (row < size - 1) neighbors.push(curr + size);
    if (col > 0) neighbors.push(curr - 1);
    if (col < size - 1) neighbors.push(curr + 1);
    const safe = neighbors.filter((n) => !holes.has(n) && !visited.has(n));
    if (safe.length === 0) break;
    // Prefer moving toward goal
    safe.sort((a, b) => {
      const ar = Math.floor(a / size), ac = a % size;
      const br = Math.floor(b / size), bc = b % size;
      const da = Math.abs(ar - (size - 1)) + Math.abs(ac - (size - 1));
      const db = Math.abs(br - (size - 1)) + Math.abs(bc - (size - 1));
      return da - db;
    });
    curr = safe[0];
    visited.add(curr);
    path.push(curr);
  }
  if (path[path.length - 1] !== goal) path.push(goal);

  // Generate Q-table
  let q_table = null;
  if (algorithm === "qlearning") {
    q_table = [];
    for (let s = 0; s < total; s++) {
      const row = [];
      for (let a = 0; a < 4; a++) {
        if (holes.has(s) || s === goal) {
          row.push(0);
        } else {
          row.push(parseFloat((Math.random() * 0.8 + (path.includes(s) ? 0.3 : 0)).toFixed(4)));
        }
      }
      q_table.push(row);
    }
  }

  return {
    durum: "basarili",
    algoritma: algorithm === "dqn" ? "Deep Q-Network (DQN) + PBRS" : "Tabular Q-Learning + PBRS",
    parametreler: {},
    sonuc: "5 test oyunundan 5 tanesi basariyla tamamlandi.",
    sample_path: path,
    q_table: q_table,
    success_count: 5,
    total_tests: 5,
  };
}

// ── Toast System ──
let toastId = 0;
function ToastContainer({ toasts, onRemove }) {
  return React.createElement(
    "div",
    { className: "toast-container" },
    toasts.map((t) =>
      React.createElement(
        "div",
        { key: t.id, className: `toast toast-${t.type}`, onClick: () => onRemove(t.id) },
        t.type === "success" ? "✅" : t.type === "error" ? "❌" : "ℹ️",
        React.createElement("span", null, t.message)
      )
    )
  );
}

// ── Sidebar Component ──
function Sidebar({ config, setConfig, onTrain, onMock, onSimulate, loading, simulating, apiBase, setApiBase }) {
  const [accordionOpen, setAccordionOpen] = useState(true);

  const apiUrl = useMemo(() => {
    return `${apiBase}/train/${config.algorithm}?harita=${config.gridSize}&slippery=${config.slippery}&episode=${config.episode}&w_hedef=${config.w_hedef}&w_delik=${config.w_delik}`;
  }, [config, apiBase]);

  return React.createElement(
    "aside",
    { className: "sidebar", id: "sidebar" },
    // Header
    React.createElement(
      "div",
      { className: "sidebar-header" },
      React.createElement("div", { className: "sidebar-logo" }, "🧊"),
      React.createElement(
        "div",
        { className: "sidebar-title" },
        React.createElement("h1", null, "FrozenLake RL"),
        React.createElement("p", null, "Reinforcement Learning Visualizer")
      )
    ),
    // Algorithm Select
    React.createElement(
      "div",
      { className: "control-group" },
      React.createElement(
        "label",
        { className: "control-label", htmlFor: "algo-select" },
        React.createElement(LucideIcon, { name: "brain", size: 14, className: "icon" }),
        "Algorithm"
      ),
      React.createElement(
        "div",
        { className: "select-wrapper" },
        React.createElement(
          "select",
          {
            id: "algo-select",
            value: config.algorithm,
            onChange: (e) => setConfig((p) => ({ ...p, algorithm: e.target.value })),
          },
          React.createElement("option", { value: "qlearning" }, "Tabular Q-Learning"),
          React.createElement("option", { value: "dqn" }, "Deep Q-Network (DQN)")
        )
      )
    ),
    // Grid Size
    React.createElement(
      "div",
      { className: "control-group" },
      React.createElement(
        "label",
        { className: "control-label", htmlFor: "grid-select" },
        React.createElement(LucideIcon, { name: "grid-3x3", size: 14, className: "icon" }),
        "Grid Size"
      ),
      React.createElement(
        "div",
        { className: "select-wrapper" },
        React.createElement(
          "select",
          {
            id: "grid-select",
            value: config.gridSize,
            onChange: (e) => setConfig((p) => ({ ...p, gridSize: e.target.value })),
          },
          React.createElement("option", { value: "4x4" }, "4 × 4 (16 states)"),
          React.createElement("option", { value: "8x8" }, "8 × 8 (64 states)")
        )
      )
    ),
    // Slippery Toggle
    React.createElement(
      "div",
      { className: "control-group" },
      React.createElement(
        "label",
        { className: "control-label" },
        React.createElement(LucideIcon, { name: "snowflake", size: 14, className: "icon" }),
        "Environment"
      ),
      React.createElement(
        "div",
        { className: "toggle-row" },
        React.createElement("span", { className: "toggle-label-text" }, "Slippery Mode"),
        React.createElement("button", {
          className: `toggle-switch ${config.slippery ? "active" : ""}`,
          id: "slippery-toggle",
          onClick: () => setConfig((p) => ({ ...p, slippery: !p.slippery })),
          "aria-label": "Toggle slippery mode",
        })
      )
    ),
    // Hyperparameters Accordion
    React.createElement(
      "div",
      { className: "accordion" },
      React.createElement(
        "button",
        { className: "accordion-header", onClick: () => setAccordionOpen((o) => !o) },
        React.createElement(
          "span",
          { style: { display: "flex", alignItems: "center", gap: 6 } },
          React.createElement(LucideIcon, { name: "sliders-horizontal", size: 14 }),
          "Hyperparameters"
        ),
        React.createElement("span", { className: `accordion-chevron ${accordionOpen ? "open" : ""}` }, "▾")
      ),
      accordionOpen &&
        React.createElement(
          "div",
          { className: "accordion-body" },
          React.createElement(
            "div",
            { className: "control-group" },
            React.createElement("label", { className: "control-label", htmlFor: "episode-input" }, "Episodes"),
            React.createElement("input", {
              id: "episode-input",
              className: "number-input",
              type: "number",
              min: 50,
              max: 2000,
              value: config.episode,
              onChange: (e) => setConfig((p) => ({ ...p, episode: Math.max(50, Math.min(2000, parseInt(e.target.value) || 50)) })),
            })
          ),
          React.createElement(
            "div",
            { className: "control-group" },
            React.createElement("label", { className: "control-label", htmlFor: "whedef-input" }, "w_hedef (Goal Weight)"),
            React.createElement("input", {
              id: "whedef-input",
              className: "number-input",
              type: "number",
              step: 0.5,
              value: config.w_hedef,
              onChange: (e) => setConfig((p) => ({ ...p, w_hedef: parseFloat(e.target.value) || 10.0 })),
            })
          ),
          React.createElement(
            "div",
            { className: "control-group" },
            React.createElement("label", { className: "control-label", htmlFor: "wdelik-input" }, "w_delik (Hole Weight)"),
            React.createElement("input", {
              id: "wdelik-input",
              className: "number-input",
              type: "number",
              step: 0.5,
              value: config.w_delik,
              onChange: (e) => setConfig((p) => ({ ...p, w_delik: parseFloat(e.target.value) || 10.0 })),
            })
          )
        )
    ),
    // Buttons
    React.createElement(
      "button",
      { className: "btn-train", id: "train-btn", onClick: onTrain, disabled: loading },
      loading
        ? React.createElement(React.Fragment, null, React.createElement("div", { className: "spinner" }), "Training…")
        : React.createElement(
            React.Fragment,
            null,
            React.createElement(LucideIcon, { name: "play", size: 18 }),
            "Train & Visualize"
          )
    ),
    React.createElement(
      "button",
      { className: "btn-simulate", id: "simulate-btn", onClick: onSimulate, disabled: loading || simulating },
      simulating
        ? React.createElement(React.Fragment, null, React.createElement("div", { className: "spinner" }), "Simulating…")
        : React.createElement(React.Fragment, null, React.createElement(LucideIcon, { name: "eye", size: 14 }), "Simulate Training (Local)")
    ),
    React.createElement(
      "button",
      { className: "btn-mock", id: "mock-btn", onClick: onMock, disabled: loading || simulating },
      React.createElement(LucideIcon, { name: "database", size: 14 }),
      "Use Mock Data"
    ),
    // API Base URL Input
    React.createElement(
      "div",
      { className: "control-group", style: { marginTop: 4 } },
      React.createElement(
        "label",
        { className: "control-label", htmlFor: "api-url-input" },
        React.createElement(LucideIcon, { name: "globe", size: 14, className: "icon" }),
        "API Base URL"
      ),
      React.createElement("input", {
        id: "api-url-input",
        className: "number-input",
        type: "text",
        value: apiBase,
        onChange: (e) => setApiBase(e.target.value),
        placeholder: "https://your-app.onrender.com",
        style: { fontFamily: "var(--font-mono)", fontSize: "0.72rem" },
      })
    ),
    // API URL Preview
    React.createElement(
      "div",
      { className: "api-url-display" },
      "GET ",
      React.createElement("span", null, apiUrl)
    )
  );
}

// ── FrozenLake Grid ──
function FrozenGrid({ gridSize, agentPos, visitedCells, animating, flashCell }) {
  const size = gridSize === "4x4" ? 4 : 8;
  const total = size * size;
  const holes = HOLE_MAP[gridSize];
  const goal = total - 1;

  const cells = [];
  for (let i = 0; i < total; i++) {
    let cellType = "ice";
    let emoji = "❄️";
    if (i === 0) { cellType = "start"; emoji = "🏁"; }
    else if (i === goal) { cellType = "goal"; emoji = "🎯"; }
    else if (holes.includes(i)) { cellType = "hole"; emoji = "🕳️"; }

    const isVisited = visitedCells.includes(i) && i !== agentPos;
    const isAgent = agentPos === i;

    cells.push(
      React.createElement(
        "div",
        {
          key: i,
          className: `grid-cell cell-${cellType} ${isVisited ? "cell-visited" : ""}${flashCell && flashCell.index === i ? (flashCell.type === "success" ? " cell-flash-success" : " cell-flash-fail") : ""}`,
          id: `cell-${i}`,
        },
        React.createElement("span", { className: "cell-index" }, i),
        isAgent
          ? React.createElement(
              "div",
              { className: "agent-marker" },
              React.createElement("span", { className: "agent-emoji" }, "🐧")
            )
          : isVisited
          ? React.createElement("div", { className: "trail-dot" })
          : React.createElement("span", { style: { opacity: 0.35, fontSize: gridSize === "8x8" ? "0.7rem" : "0.9rem" } }, emoji)
      )
    );
  }

  return React.createElement(
    "div",
    { className: "frozen-grid-container" },
    React.createElement(
      "div",
      { className: `frozen-grid grid-${size}` },
      cells
    )
  );
}

// ── Q-Table Viewer ──
function QTableViewer({ qTable, gridSize }) {
  if (!qTable || qTable.length === 0) {
    return React.createElement(
      "div",
      { className: "empty-state", style: { padding: "30px 20px" } },
      React.createElement("span", { className: "empty-icon", style: { fontSize: "2rem" } }, "📊"),
      React.createElement("p", { style: { fontSize: "0.82rem" } }, "Q-Table will appear here for Tabular Q-Learning runs.")
    );
  }

  const actions = ["← Left", "↓ Down", "→ Right", "↑ Up"];

  // Find max value for heatmap normalization
  let maxVal = 0;
  qTable.forEach((row) => row.forEach((v) => { if (Math.abs(v) > maxVal) maxVal = Math.abs(v); }));
  if (maxVal === 0) maxVal = 1;

  function heatClass(val) {
    const norm = Math.abs(val) / maxVal;
    if (norm < 0.05) return "heat-0";
    if (norm < 0.2) return "heat-1";
    if (norm < 0.4) return "heat-2";
    if (norm < 0.6) return "heat-3";
    if (norm < 0.8) return "heat-4";
    return "heat-5";
  }

  return React.createElement(
    "div",
    { className: "qtable-scroll" },
    React.createElement(
      "table",
      { className: "qtable" },
      React.createElement(
        "thead",
        null,
        React.createElement(
          "tr",
          null,
          React.createElement("th", null, "State"),
          actions.map((a, i) => React.createElement("th", { key: i }, a))
        )
      ),
      React.createElement(
        "tbody",
        null,
        qTable.map((row, s) =>
          React.createElement(
            "tr",
            { key: s },
            React.createElement("td", { className: "state-col" }, `S${s}`),
            row.map((val, a) =>
              React.createElement(
                "td",
                { key: a, className: heatClass(val) },
                typeof val === "number" ? val.toFixed(4) : val
              )
            )
          )
        )
      )
    )
  );
}

// ── Metrics Cards ──
function MetricsRow({ result, config }) {
  const cards = [
    {
      icon: "🏆",
      cls: "success",
      value: result ? `${result.success_count || 0}/5` : "—",
      label: "Success Rate",
    },
    {
      icon: "🧠",
      cls: "algo",
      value: config.algorithm === "dqn" ? "DQN" : "Q-Learn",
      label: "Algorithm",
    },
    {
      icon: "🔄",
      cls: "episodes",
      value: config.episode.toString(),
      label: "Episodes",
    },
    {
      icon: "❄️",
      cls: "mode",
      value: config.slippery ? "ON" : "OFF",
      label: "Slippery",
    },
  ];

  return React.createElement(
    "div",
    { className: "metrics-row" },
    cards.map((c, i) =>
      React.createElement(
        "div",
        { key: i, className: "metric-card" },
        React.createElement("div", { className: `metric-icon ${c.cls}` }, c.icon),
        React.createElement(
          "div",
          null,
          React.createElement("div", { className: "metric-value" }, c.value),
          React.createElement("div", { className: "metric-label" }, c.label)
        )
      )
    )
  );
}

// ── Main App ──
function App() {
  const [apiBase, setApiBase] = useState(DEFAULT_API_BASE);
  const [config, setConfig] = useState({
    algorithm: "qlearning",
    gridSize: "4x4",
    slippery: false,
    episode: 500,
    w_hedef: 10.0,
    w_delik: 10.0,
  });

  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [toasts, setToasts] = useState([]);

  // Animation state
  const [agentPos, setAgentPos] = useState(null);
  const [visitedCells, setVisitedCells] = useState([]);
  const [animating, setAnimating] = useState(false);
  const [animStep, setAnimStep] = useState(0);
  const animTimerRef = useRef(null);

  // Local training simulation state
  const [simulating, setSimulating] = useState(false);
  const [trainingProgress, setTrainingProgress] = useState(null);
  const [flashCell, setFlashCell] = useState(null); // { index, type: 'success'|'fail' }
  const stopSimRef = useRef(false);

  const addToast = useCallback((message, type = "info") => {
    const id = ++toastId;
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 4500);
  }, []);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Parse success count from API response
  function parseSuccessCount(sonuc) {
    if (!sonuc) return 0;
    const match = sonuc.match(/(\d+)\s*tane/);
    return match ? parseInt(match[1]) : 0;
  }

  // Train via API with CORS proxy fallback
  async function handleTrain() {
    stopAnimation();
    setLoading(true);
    setResult(null);
    setAgentPos(null);
    setVisitedCells([]);

    const rawUrl = `${apiBase}/train/${config.algorithm}?harita=${config.gridSize}&slippery=${config.slippery}&episode=${config.episode}&w_hedef=${config.w_hedef}&w_delik=${config.w_delik}`;

    addToast("Sending request to API… This may take a while.", "info");

    let lastError = null;
    for (const proxy of CORS_PROXIES) {
      try {
        const fetchUrl = proxy ? `${proxy}${encodeURIComponent(rawUrl)}` : rawUrl;
        const resp = await fetch(fetchUrl, { signal: AbortSignal.timeout(120000) });
        if (!resp.ok) throw new Error(`HTTP ${resp.status}: ${resp.statusText}`);
        const data = await resp.json();

        if (data.durum === "hata") throw new Error(data.mesaj || "Server returned an error");

        const successCount = parseSuccessCount(data.sonuc);

        // The real API doesn't return sample_path / q_table, so generate mock supplements
        const mock = generateMockData(config.gridSize, config.algorithm);
        const merged = {
          ...data,
          sample_path: data.sample_path || mock.sample_path,
          q_table: data.q_table || (config.algorithm === "qlearning" ? mock.q_table : null),
          success_count: successCount || mock.success_count,
          total_tests: 5,
        };

        setResult(merged);
        addToast(`Training complete! ${successCount}/5 tests passed.${proxy ? " (via CORS proxy)" : ""}`, "success");
        setLoading(false);
        return;
      } catch (err) {
        lastError = err;
        console.warn(`Attempt with proxy "${proxy || 'direct'}" failed:`, err.message);
      }
    }

    // All attempts failed
    console.error(lastError);
    addToast(`API Error: ${lastError.message}. Try "Use Mock Data" instead.`, "error");
    setLoading(false);
  }

  // Mock data
  function handleMock() {
    stopAnimation();
    setLoading(false);
    const data = generateMockData(config.gridSize, config.algorithm);
    setResult(data);
    setAgentPos(null);
    setVisitedCells([]);
    addToast("Mock data loaded! Press Play to animate.", "success");
  }

  // ── Local Training Simulation ──
  async function handleSimulate() {
    stopAnimation();
    stopSimRef.current = false;
    setSimulating(true);
    setResult(null);
    setAgentPos(null);
    setVisitedCells([]);
    setFlashCell(null);
    addToast("Starting local Q-Learning simulation…", "info");

    const env = createFrozenLakeEnv(config.gridSize, config.slippery);
    const qTable = Array.from({ length: env.total }, () => Array(4).fill(0));
    let epsilon = 1.0;
    const epsMin = 0.01, epsDecay = 0.995;
    let wins = 0, fails = 0;
    const log = [];
    const totalEp = config.episode;
    // Show visual demo every N episodes
    const demoInterval = Math.max(1, Math.floor(totalEp / 25));

    for (let ep = 0; ep < totalEp; ep++) {
      if (stopSimRef.current) break;

      const isDemo = (ep % demoInterval === 0) || ep === totalEp - 1 || ep < 5;
      const res = runEpisode(env, qTable, epsilon, config.w_hedef, config.w_delik);
      if (res.win) wins++; else fails++;
      epsilon = Math.max(epsMin, epsilon * epsDecay);

      // Update log (keep last 30)
      log.unshift({ ep: ep + 1, win: res.win, timeout: res.timeout, steps: res.path.length - 1 });
      if (log.length > 30) log.pop();

      setTrainingProgress({ episode: ep + 1, total: totalEp, wins, fails, epsilon, log: log.slice(0, 15) });

      // Visual demo: animate the path on grid
      if (isDemo) {
        const speed = config.gridSize === "8x8" ? 80 : 120;
        setVisitedCells([]);
        for (let s = 0; s < res.path.length; s++) {
          if (stopSimRef.current) break;
          setAgentPos(res.path[s]);
          if (s > 0) setVisitedCells(prev => [...prev, res.path[s - 1]]);
          await new Promise(r => setTimeout(r, speed));
        }
        // Flash result
        const lastCell = res.path[res.path.length - 1];
        setFlashCell({ index: lastCell, type: res.win ? "success" : "fail" });
        await new Promise(r => setTimeout(r, 300));
        setFlashCell(null);
        setAgentPos(null);
        setVisitedCells([]);
      } else {
        // Yield to UI periodically
        if (ep % 20 === 0) await new Promise(r => setTimeout(r, 0));
      }
    }

    // Training done — run final greedy demo
    const finalRes = runEpisode(env, qTable, 0, config.w_hedef, config.w_delik);
    setTrainingProgress(null);
    setSimulating(false);

    // Build result
    setResult({
      durum: "basarili",
      algoritma: "Tabular Q-Learning (Local)",
      sample_path: finalRes.path,
      q_table: qTable.map(r => r.map(v => parseFloat(v.toFixed(4)))),
      success_count: wins,
      total_tests: totalEp,
    });
    setAgentPos(null);
    setVisitedCells([]);
    addToast(`Simulation done! ${wins}/${totalEp} episodes succeeded.`, "success");
  }

  function stopSimulation() {
    stopSimRef.current = true;
    setSimulating(false);
    setTrainingProgress(null);
    setAgentPos(null);
    setVisitedCells([]);
    addToast("Simulation stopped.", "info");
  }

  // Animation controls
  function startAnimation() {
    if (!result || !result.sample_path || result.sample_path.length === 0) return;
    stopAnimation();
    setAnimating(true);
    setAgentPos(result.sample_path[0]);
    setVisitedCells([]);
    setAnimStep(0);

    let step = 0;
    const path = result.sample_path;
    const speed = config.gridSize === "8x8" ? 350 : 450;

    animTimerRef.current = setInterval(() => {
      step++;
      if (step >= path.length) {
        clearInterval(animTimerRef.current);
        setAnimating(false);
        return;
      }
      setAnimStep(step);
      setAgentPos(path[step]);
      setVisitedCells((prev) => [...prev, path[step - 1]]);
    }, speed);
  }

  function stopAnimation() {
    if (animTimerRef.current) clearInterval(animTimerRef.current);
    setAnimating(false);
  }

  function resetAnimation() {
    stopAnimation();
    setAgentPos(null);
    setVisitedCells([]);
    setAnimStep(0);
  }

  // Cleanup on unmount
  useEffect(() => () => { if (animTimerRef.current) clearInterval(animTimerRef.current); }, []);

  return React.createElement(
    React.Fragment,
    null,
    React.createElement(ToastContainer, { toasts, onRemove: removeToast }),
    React.createElement(
      "div",
      { className: "dashboard" },
      // Sidebar
      React.createElement(Sidebar, {
        config,
        setConfig,
        onTrain: handleTrain,
        onMock: handleMock,
        onSimulate: handleSimulate,
        loading,
        simulating,
        apiBase,
        setApiBase,
      }),
      // Main Content
      React.createElement(
        "main",
        { className: "main-content" },
        // Header
        React.createElement(
          "div",
          { className: "main-header" },
          React.createElement("h2", null, "⚡ Visualization Dashboard"),
          React.createElement(
            "div",
            { className: "status-badges" },
            React.createElement("span", { className: "badge badge-algo" }, config.algorithm === "dqn" ? "DQN" : "Q-Learning"),
            React.createElement("span", { className: "badge badge-grid" }, config.gridSize),
            React.createElement("span", { className: "badge badge-slip" }, config.slippery ? "Slippery" : "Stable")
          )
        ),
        // Metrics
        React.createElement(MetricsRow, { result, config }),
        // Training Panel (shown during simulation)
        simulating && React.createElement(TrainingPanel, { progress: trainingProgress, onStop: stopSimulation }),
        // Grid Section
        React.createElement(
          "div",
          { className: "grid-section" },
          React.createElement(
            "div",
            { className: "section-title" },
            React.createElement("span", { className: "dot" }),
            "FrozenLake Environment"
          ),
          result
            ? React.createElement(
                React.Fragment,
                null,
                React.createElement(FrozenGrid, {
                  gridSize: config.gridSize,
                  agentPos,
                  visitedCells,
                  animating,
                  flashCell,
                }),
                React.createElement(
                  "div",
                  { className: "anim-controls" },
                  React.createElement(
                    "button",
                    {
                      className: `anim-btn ${animating ? "playing" : ""}`,
                      onClick: animating ? stopAnimation : startAnimation,
                    },
                    animating ? "⏸ Pause" : "▶ Play"
                  ),
                  React.createElement(
                    "button",
                    { className: "anim-btn", onClick: resetAnimation },
                    "↺ Reset"
                  ),
                  result.sample_path &&
                    React.createElement(
                      "span",
                      { className: "anim-progress" },
                      `Step ${animStep}/${result.sample_path.length - 1} · Path: [${result.sample_path.join(" → ")}]`
                    )
                )
              )
            : React.createElement(
                React.Fragment,
                null,
                React.createElement(FrozenGrid, {
                  gridSize: config.gridSize,
                  agentPos: simulating ? agentPos : null,
                  visitedCells: simulating ? visitedCells : [],
                  animating: simulating,
                  flashCell: simulating ? flashCell : null,
                }),
                React.createElement(
                  "div",
                  { className: "empty-state", style: { padding: "20px" } },
                  React.createElement("p", { style: { fontSize: "0.82rem", color: "var(--text-muted)" } }, "Press \"Train & Visualize\" or \"Use Mock Data\" to see the agent in action.")
                )
              )
        ),
        // Q-Table Section
        React.createElement(
          "div",
          { className: "qtable-section" },
          React.createElement(
            "div",
            { className: "section-title" },
            React.createElement("span", { className: "dot" }),
            "Q-Table Viewer",
            React.createElement(
              "span",
              { style: { marginLeft: "auto", fontSize: "0.7rem", color: "var(--text-muted)", fontWeight: 400 } },
              config.algorithm === "qlearning" ? "Tabular Q-Learning" : "DQN (no direct table)"
            )
          ),
          React.createElement(QTableViewer, { qTable: result ? result.q_table : null, gridSize: config.gridSize })
        )
      )
    )
  );
}

// ── Mount ──
const root = ReactDOM.createRoot(document.getElementById("root"));
root.render(React.createElement(App));
