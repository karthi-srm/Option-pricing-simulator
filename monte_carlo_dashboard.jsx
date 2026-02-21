import { useState, useEffect, useRef, useCallback } from "react";

const API_URL = "http://localhost:5050";

// ─── Canvas Charts ────────────────────────────────────────────────────────────
function PathChart({ data, payload }) {
  const canvasRef = useRef();
  useEffect(() => {
    if (!data || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = canvas.offsetWidth * dpr;
    canvas.height = canvas.offsetHeight * dpr;
    const ctx = canvas.getContext("2d");
    ctx.scale(dpr, dpr);
    const W = canvas.offsetWidth, H = canvas.offsetHeight;
    const pL = 54, pR = 14, pT = 10, pB = 30, cW = W - pL - pR, cH = H - pT - pB;

    let mn = Infinity, mx = -Infinity;
    data.sample_paths.forEach(p => p.forEach(v => { if (v < mn) mn = v; if (v > mx) mx = v; }));
    mn = Math.min(mn, payload.strike) * 0.9; mx = Math.max(mx, payload.strike) * 1.1;
    const tx = i => pL + (i / data.steps) * cW;
    const ty = v => pT + (1 - (v - mn) / (mx - mn)) * cH;

    const COLS = ["rgba(59,130,246,0.25)", "rgba(6,182,212,0.2)", "rgba(168,85,247,0.18)", "rgba(245,158,11,0.16)", "rgba(16,185,129,0.17)"];

    ctx.strokeStyle = "rgba(255,255,255,0.04)"; ctx.lineWidth = 1;
    for (let g = 0; g <= 5; g++) {
      const yy = pT + (g / 5) * cH;
      ctx.beginPath(); ctx.moveTo(pL, yy); ctx.lineTo(W - pR, yy); ctx.stroke();
      ctx.fillStyle = "rgba(148,163,184,0.55)"; ctx.font = `10px 'JetBrains Mono',monospace`;
      ctx.textAlign = "right"; ctx.fillText("$" + (mx - (g / 5) * (mx - mn)).toFixed(0), pL - 5, yy + 4);
    }
    [0, 0.25, 0.5, 0.75, 1].forEach(pct => {
      ctx.fillStyle = "rgba(148,163,184,0.4)"; ctx.font = "10px monospace"; ctx.textAlign = "center";
      ctx.fillText((pct * payload.time).toFixed(2) + "y", pL + pct * cW, pT + cH + 20);
    });

    data.sample_paths.forEach((path, i) => {
      ctx.beginPath(); ctx.moveTo(tx(0), ty(path[0]));
      path.forEach((v, j) => j && ctx.lineTo(tx(j), ty(v)));
      ctx.strokeStyle = COLS[i % COLS.length]; ctx.lineWidth = 0.85; ctx.stroke();
    });

    ctx.shadowColor = "#06b6d4"; ctx.shadowBlur = 10;
    ctx.beginPath(); ctx.moveTo(tx(0), ty(data.mean_path[0]));
    data.mean_path.forEach((v, j) => j && ctx.lineTo(tx(j), ty(v)));
    ctx.strokeStyle = "#06b6d4"; ctx.lineWidth = 2.2; ctx.stroke(); ctx.shadowBlur = 0;

    const ky = ty(payload.strike);
    ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.moveTo(pL, ky); ctx.lineTo(W - pR, ky);
    ctx.strokeStyle = "rgba(255,255,255,0.45)"; ctx.lineWidth = 1.2; ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = "rgba(226,232,240,0.7)"; ctx.font = "10px monospace"; ctx.textAlign = "left";
    ctx.fillText("K=$" + payload.strike, pL + 6, ky - 5);
  }, [data, payload]);
  return <canvas ref={canvasRef} style={{ width: "100%", height: "100%", display: "block" }} />;
}

function DistChart({ data, payload }) {
  const canvasRef = useRef();
  useEffect(() => {
    if (!data || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = canvas.offsetWidth * dpr;
    canvas.height = canvas.offsetHeight * dpr;
    const ctx = canvas.getContext("2d");
    ctx.scale(dpr, dpr);
    const W = canvas.offsetWidth, H = canvas.offsetHeight;
    const pL = 48, pR = 14, pT = 8, pB = 26, cW = W - pL - pR, cH = H - pT - pB;
    const { counts, bins } = data.hist_data;
    const maxC = Math.max(...counts);
    const minB = bins[0], maxB = bins[bins.length - 1];
    const bx = v => pL + (v - minB) / (maxB - minB) * cW;
    const isCall = payload.type === "call";

    counts.forEach((c, i) => {
      if (!c) return;
      const x1 = bx(bins[i]), x2 = bx(bins[i + 1]), h = (c / maxC) * cH;
      const mid = (bins[i] + bins[i + 1]) / 2;
      const itm = isCall ? mid > payload.strike : mid < payload.strike;
      const g = ctx.createLinearGradient(0, pT + cH - h, 0, pT + cH);
      if (itm) { g.addColorStop(0, "rgba(16,185,129,0.8)"); g.addColorStop(1, "rgba(16,185,129,0.15)"); }
      else { g.addColorStop(0, "rgba(244,63,94,0.7)"); g.addColorStop(1, "rgba(244,63,94,0.1)"); }
      ctx.fillStyle = g;
      const rr = 3; const bw = x2 - x1 - 1;
      ctx.beginPath(); ctx.moveTo(x1 + rr, pT + cH - h); ctx.lineTo(x2 - 1 - rr, pT + cH - h);
      ctx.arcTo(x2 - 1, pT + cH - h, x2 - 1, pT + cH - h + rr, rr); ctx.lineTo(x2 - 1, pT + cH);
      ctx.lineTo(x1, pT + cH); ctx.lineTo(x1, pT + cH - h + rr); ctx.arcTo(x1, pT + cH - h, x1 + rr, pT + cH - h, rr);
      ctx.closePath(); ctx.fill();
    });

    const kx = bx(payload.strike);
    ctx.setLineDash([4, 3]); ctx.beginPath(); ctx.moveTo(kx, pT); ctx.lineTo(kx, pT + cH);
    ctx.strokeStyle = "rgba(255,255,255,0.5)"; ctx.lineWidth = 1.2; ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = "rgba(226,232,240,0.7)"; ctx.font = "10px monospace"; ctx.textAlign = "center";
    ctx.fillText("K", kx, pT + 10);
    [0, 0.25, 0.5, 0.75, 1].forEach(pct => {
      ctx.fillStyle = "rgba(148,163,184,0.45)"; ctx.textAlign = "center";
      ctx.fillText("$" + (minB + pct * (maxB - minB)).toFixed(0), pL + pct * cW, pT + cH + 18);
    });
  }, [data, payload]);
  return <canvas ref={canvasRef} style={{ width: "100%", height: "100%", display: "block" }} />;
}

function CIChart({ data }) {
  const canvasRef = useRef();
  useEffect(() => {
    if (!data || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = canvas.offsetWidth * dpr;
    canvas.height = canvas.offsetHeight * dpr;
    const ctx = canvas.getContext("2d");
    ctx.scale(dpr, dpr);
    const W = canvas.offsetWidth, H = canvas.offsetHeight;
    const pL = 56, pR = 14, pT = 12, pB = 26, cW = W - pL - pR, cH = H - pT - pB;
    const ns = [50, 100, 200, 300, 500, 700, 1000, 1500, 2000, 3000, 5000].filter(n => n <= data.n_simulations);
    if (ns.length < 2) return;
    const pts = ns.map(n => ({ n, price: data.mc_price, ci: 1.96 * data.std_error * Math.sqrt(data.n_simulations / n) }));
    const allV = pts.flatMap(pt => [pt.price - pt.ci, pt.price + pt.ci]);
    const minV = Math.min(...allV) * 0.994, maxV = Math.max(...allV) * 1.006;
    const tx = i => pL + (i / (pts.length - 1)) * cW;
    const ty = v => pT + (1 - (v - minV) / (maxV - minV)) * cH;

    ctx.strokeStyle = "rgba(255,255,255,0.04)"; ctx.lineWidth = 1;
    for (let g = 0; g <= 4; g++) {
      const yy = pT + (g / 4) * cH; ctx.beginPath(); ctx.moveTo(pL, yy); ctx.lineTo(W - pR, yy); ctx.stroke();
      ctx.fillStyle = "rgba(148,163,184,0.5)"; ctx.font = "10px monospace"; ctx.textAlign = "right";
      ctx.fillText("$" + (maxV - (g / 4) * (maxV - minV)).toFixed(3), pL - 4, yy + 4);
    }

    ctx.beginPath(); ctx.moveTo(tx(0), ty(pts[0].price + pts[0].ci));
    pts.forEach((_, i) => ctx.lineTo(tx(i), ty(pts[i].price + pts[i].ci)));
    pts.slice().reverse().forEach((_, i) => ctx.lineTo(tx(pts.length - 1 - i), ty(pts[pts.length - 1 - i].price - pts[pts.length - 1 - i].ci)));
    ctx.closePath(); ctx.fillStyle = "rgba(59,130,246,0.13)"; ctx.fill();

    ["top", "bot"].forEach(w => {
      ctx.beginPath(); ctx.moveTo(tx(0), ty(w === "top" ? pts[0].price + pts[0].ci : pts[0].price - pts[0].ci));
      pts.forEach((_, i) => ctx.lineTo(tx(i), ty(w === "top" ? pts[i].price + pts[i].ci : pts[i].price - pts[i].ci)));
      ctx.strokeStyle = "rgba(59,130,246,0.4)"; ctx.lineWidth = 1; ctx.stroke();
    });

    ctx.shadowColor = "#f59e0b"; ctx.shadowBlur = 7;
    ctx.beginPath(); ctx.moveTo(tx(0), ty(pts[0].price));
    pts.forEach((_, i) => ctx.lineTo(tx(i), ty(pts[i].price)));
    ctx.strokeStyle = "#f59e0b"; ctx.lineWidth = 2; ctx.stroke(); ctx.shadowBlur = 0;

    pts.forEach((pt, i) => {
      if (i % 2 === 0) {
        ctx.fillStyle = "rgba(148,163,184,0.45)"; ctx.font = "9px monospace"; ctx.textAlign = "center";
        ctx.fillText(pt.n >= 1000 ? (pt.n / 1000) + "k" : pt.n, tx(i), pT + cH + 18);
      }
    });
    ctx.fillStyle = "rgba(148,163,184,0.4)"; ctx.font = "10px sans-serif"; ctx.textAlign = "center";
    ctx.fillText("Simulations (N)", pL + cW / 2, H - 4);
  }, [data]);
  return <canvas ref={canvasRef} style={{ width: "100%", height: "100%", display: "block" }} />;
}

// ─── Main App ─────────────────────────────────────────────────────────────────
export default function App() {
  const [optType, setOptType] = useState("call");
  const [spot, setSpot] = useState(100);
  const [strike, setStrike] = useState(100);
  const [vol, setVol] = useState(20);
  const [rate, setRate] = useState(5);
  const [timeM, setTimeM] = useState(12);
  const [nSims, setNSims] = useState(1000);
  const [data, setData] = useState(null);
  const [payload, setPayload] = useState(null);
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState(null);
  const [activeNav, setActiveNav] = useState("Simulator");

  const run = useCallback(async () => {
    setRunning(true); setProgress(30); setError(null);
    const p = { spot, strike, volatility: vol / 100, rate: rate / 100, time: timeM / 12, type: optType };
    try {
      const res = await fetch(`${API_URL}/api/simulate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          spot: p.spot,
          strike: p.strike,
          rate: p.rate,
          volatility: p.volatility,
          time: p.time,
          simulations: nSims,
          steps: 252,
          type: p.type,
        }),
      });
      if (!res.ok) { const e = await res.json(); throw new Error(e.error || "Server error"); }
      const result = await res.json();
      setData(result); setPayload(p);
      setProgress(100);
      setTimeout(() => { setProgress(0); setRunning(false); }, 600);
    } catch (err) {
      setError(err.message || "Cannot reach backend at " + API_URL);
      setProgress(0); setRunning(false);
    }
  }, [spot, strike, vol, rate, timeM, nSims, optType]);

  useEffect(() => { run(); }, []);

  const Slider = ({ label, value, min, max, step = 1, format, onChange }) => (
    <div style={{ marginBottom: 14 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 7 }}>
        <span style={{ fontSize: 11, fontWeight: 500, color: "#94a3b8", letterSpacing: "0.3px" }}>{label}</span>
        <span style={{ fontFamily: "'JetBrains Mono',monospace", fontSize: 11.5, fontWeight: 600, color: "#3b82f6", background: "rgba(59,130,246,0.12)", padding: "2px 7px", borderRadius: 5 }}>{format(value)}</span>
      </div>
      <div style={{ position: "relative" }}>
        <input type="range" min={min} max={max} step={step} value={value}
          onChange={e => onChange(parseFloat(e.target.value))}
          style={{ width: "100%", height: 4, appearance: "none", background: `linear-gradient(90deg,#3b82f6 ${((value - min) / (max - min)) * 100}%,rgba(255,255,255,0.08) ${((value - min) / (max - min)) * 100}%)`, borderRadius: 2, outline: "none", cursor: "pointer" }} />
      </div>
    </div>
  );

  const KPI = ({ label, value, sub, color, accent, icon }) => (
    <div style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 14, padding: "18px 20px", position: "relative", overflow: "hidden", transition: "border-color 0.2s" }}>
      <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: 1, background: `linear-gradient(90deg,transparent,${accent},transparent)` }} />
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
        <div style={{ fontSize: 10.5, fontWeight: 500, color: "#94a3b8", letterSpacing: "0.5px", textTransform: "uppercase" }}>{label}</div>
        <div style={{ width: 30, height: 30, borderRadius: 8, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, fontWeight: 700, background: `${color}18`, color }}>{icon}</div>
      </div>
      <div style={{ fontSize: 24, fontWeight: 700, fontFamily: "'JetBrains Mono',monospace", letterSpacing: "-1px", color }}>{value ?? "—"}</div>
      <div style={{ fontSize: 10, color: "#475569", marginTop: 5, fontFamily: "'JetBrains Mono',monospace" }}>{sub}</div>
    </div>
  );

  const navItems = [
    { section: "Overview", items: ["Simulator", "Analytics", "Portfolios"] },
    { section: "Tools", items: ["Greeks Calc", "Vol Surface", "Backtesting"] },
    { section: "System", items: ["Preferences"] }
  ];

  return (
    <div style={{ display: "flex", minHeight: "100vh", background: "#080c14", color: "#e2e8f0", fontFamily: "'Outfit',sans-serif", overflow: "hidden", position: "relative" }}>
      {/* Ambient blobs */}
      <div style={{ position: "fixed", top: -200, left: -200, width: 600, height: 600, background: "radial-gradient(circle,rgba(59,130,246,0.08) 0%,transparent 70%)", pointerEvents: "none", zIndex: 0 }} />
      <div style={{ position: "fixed", bottom: -200, right: -200, width: 600, height: 600, background: "radial-gradient(circle,rgba(168,85,247,0.07) 0%,transparent 70%)", pointerEvents: "none", zIndex: 0 }} />

      {/* Sidebar */}
      <aside style={{ width: 220, minHeight: "100vh", background: "rgba(13,19,32,0.9)", borderRight: "1px solid rgba(255,255,255,0.08)", backdropFilter: "blur(20px)", display: "flex", flexDirection: "column", padding: "24px 0", position: "fixed", top: 0, left: 0, zIndex: 100 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "0 20px 22px", borderBottom: "1px solid rgba(255,255,255,0.08)" }}>
          <div style={{ width: 34, height: 34, background: "linear-gradient(135deg,#3b82f6,#a855f7)", borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 17, boxShadow: "0 0 20px rgba(59,130,246,0.35)", flexShrink: 0 }}>📈</div>
          <div style={{ fontSize: 17, fontWeight: 700, letterSpacing: "-0.3px" }}>Dash<span style={{ color: "#3b82f6" }}>X</span></div>
        </div>
        <nav style={{ padding: "14px 12px", flex: 1 }}>
          {navItems.map(({ section, items }) => (
            <div key={section}>
              <div style={{ fontSize: 10, fontWeight: 600, letterSpacing: "1.5px", textTransform: "uppercase", color: "#475569", padding: "0 8px", margin: "14px 0 6px" }}>{section}</div>
              {items.map(item => (
                <div key={item} onClick={() => setActiveNav(item)}
                  style={{
                    display: "flex", alignItems: "center", gap: 10, padding: "9px 10px", borderRadius: 8, fontSize: 13, fontWeight: 500, cursor: "pointer", marginBottom: 2,
                    color: activeNav === item ? "#3b82f6" : "#94a3b8",
                    background: activeNav === item ? "rgba(59,130,246,0.15)" : "transparent",
                    boxShadow: activeNav === item ? "inset 3px 0 0 #3b82f6" : "none"
                  }}>
                  <span style={{ fontSize: 14, width: 18, textAlign: "center" }}>⬡</span> {item}
                </div>
              ))}
            </div>
          ))}
        </nav>
        <div style={{ padding: "14px 20px", borderTop: "1px solid rgba(255,255,255,0.08)", fontSize: 11, color: "#475569", lineHeight: 1.6 }}>
          Monte Carlo Pricer v2<br />GBM · Black–Scholes
        </div>
      </aside>

      {/* Main */}
      <main style={{ marginLeft: 220, flex: 1, display: "flex", flexDirection: "column", minHeight: "100vh", overflowY: "auto", position: "relative", zIndex: 1 }}>
        {/* Topbar */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "15px 28px", borderBottom: "1px solid rgba(255,255,255,0.08)", background: "rgba(8,12,20,0.75)", backdropFilter: "blur(20px)", position: "sticky", top: 0, zIndex: 50 }}>
          <div>
            <div style={{ fontSize: 17, fontWeight: 700, letterSpacing: "-0.3px" }}>Option Pricing Simulator</div>
            <div style={{ fontSize: 11, color: "#94a3b8", marginTop: 1 }}>Monte Carlo · Geometric Brownian Motion</div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 6, padding: "5px 12px", background: "rgba(16,185,129,0.1)", border: "1px solid rgba(16,185,129,0.25)", borderRadius: 20, fontSize: 11, fontWeight: 600, color: "#10b981", letterSpacing: "0.5px" }}>
              <div style={{ width: 6, height: 6, background: "#10b981", borderRadius: "50%", animation: "blink 1.5s ease infinite" }} />
              LIVE
            </div>
            <button onClick={run} disabled={running}
              style={{ display: "flex", alignItems: "center", gap: 8, padding: "9px 20px", background: running ? "rgba(99,102,241,0.5)" : "linear-gradient(135deg,#3b82f6,#6366f1)", border: "none", borderRadius: 8, color: "#fff", fontFamily: "'Outfit',sans-serif", fontSize: 13, fontWeight: 600, cursor: running ? "not-allowed" : "pointer", boxShadow: "0 4px 20px rgba(59,130,246,0.35)", letterSpacing: "0.3px", transition: "all 0.2s" }}>
              {running ? "⟳  Computing…" : "▶  Run Simulation"}
            </button>
          </div>
        </div>

        {/* Content */}
        <div style={{ padding: "22px 28px", display: "flex", flexDirection: "column", gap: 18 }}>

          {/* Error Banner */}
          {error && (
            <div style={{ background: "rgba(244,63,94,0.12)", border: "1px solid rgba(244,63,94,0.35)", borderRadius: 10, padding: "12px 18px", display: "flex", alignItems: "center", gap: 10, fontSize: 13, color: "#f43f5e" }}>
              <span style={{ fontSize: 16 }}>⚠</span>
              <span><strong>Backend error:</strong> {error}. Make sure <code>app1.py</code> is running on port 5050.</span>
            </div>
          )}

          {/* KPIs */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 14 }}>
            <KPI label="MC Option Price" value={data ? "$" + data.mc_price.toFixed(4) : null} sub={data ? "95% CI: $" + data.ci_low.toFixed(3) + " – $" + data.ci_high.toFixed(3) : "95% CI: —"} color="#3b82f6" accent="rgba(59,130,246,0.5)" icon="$" />
            <KPI label="Black–Scholes" value={data ? "$" + data.bs_price.toFixed(4) : null} sub="Analytical Formula" color="#06b6d4" accent="rgba(6,182,212,0.5)" icon="⊞" />
            <KPI label="ITM Probability" value={data ? data.itm_prob.toFixed(1) + "%" : null} sub="At Expiry" color="#10b981" accent="rgba(16,185,129,0.5)" icon="%" />
            <KPI label="Std. Error" value={data ? "±" + data.std_error.toFixed(5) : null} sub={data ? data.n_simulations.toLocaleString() + " simulated" : "— paths"} color="#f59e0b" accent="rgba(245,158,11,0.5)" icon="±" />
          </div>

          {/* Mid row */}
          <div style={{ display: "grid", gridTemplateColumns: "260px 1fr", gap: 14 }}>
            {/* Controls */}
            <div style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 14, padding: 20 }}>
              <div style={{ fontSize: 13, fontWeight: 600, display: "flex", alignItems: "center", gap: 8, marginBottom: 16 }}>
                <div style={{ width: 7, height: 7, borderRadius: "50%", background: "#3b82f6", boxShadow: "0 0 8px #3b82f6" }} /> Parameters
              </div>
              {/* Toggle */}
              <div style={{ display: "flex", background: "rgba(0,0,0,0.3)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 9, padding: 3, gap: 3, marginBottom: 16 }}>
                {["call", "put"].map(t => (
                  <button key={t} onClick={() => setOptType(t)} style={{
                    flex: 1, padding: 7, border: "none", borderRadius: 7, fontFamily: "'Outfit',sans-serif", fontSize: 12, fontWeight: 600, cursor: "pointer", letterSpacing: "1px", textTransform: "uppercase", transition: "all 0.15s",
                    background: optType === t ? (t === "call" ? "linear-gradient(135deg,rgba(16,185,129,0.3),rgba(6,182,212,0.2))" : "linear-gradient(135deg,rgba(244,63,94,0.3),rgba(245,158,11,0.1))") : "transparent",
                    color: optType === t ? (t === "call" ? "#10b981" : "#f43f5e") : "#94a3b8",
                    boxShadow: optType === t ? (t === "call" ? "0 0 12px rgba(16,185,129,0.2)" : "0 0 12px rgba(244,63,94,0.2)") : "none"
                  }}>
                    {t}
                  </button>
                ))}
              </div>
              <Slider label="Spot Price (S₀)" value={spot} min={20} max={300} format={v => "$" + v} onChange={setSpot} />
              <Slider label="Strike Price (K)" value={strike} min={20} max={300} format={v => "$" + v} onChange={setStrike} />
              <Slider label="Volatility (σ)" value={vol} min={1} max={100} format={v => v.toFixed(1) + "%"} onChange={setVol} />
              <Slider label="Risk-Free Rate (r)" value={rate} min={0} max={25} step={0.5} format={v => v.toFixed(1) + "%"} onChange={setRate} />
              <Slider label="Time to Expiry" value={timeM} min={1} max={36} format={v => (v / 12).toFixed(2) + " yr"} onChange={setTimeM} />
              <Slider label="Simulations (N)" value={nSims} min={100} max={5000} step={100} format={v => v.toLocaleString()} onChange={setNSims} />
              {/* Progress */}
              <div style={{ height: 3, background: "rgba(255,255,255,0.08)", borderRadius: 2, marginTop: 12, overflow: "hidden" }}>
                <div style={{ height: "100%", background: "linear-gradient(90deg,#3b82f6,#06b6d4)", width: progress + "%", transition: "width 0.2s", borderRadius: 2, boxShadow: "0 0 8px rgba(6,182,212,0.3)" }} />
              </div>
              {/* Mini stats */}
              <div style={{ marginTop: 16 }}>
                {[["Final Min", "fpMin", data ? "$" + data.final_prices.min.toFixed(2) : null], ["Final Max", "fpMax", data ? "$" + data.final_prices.max.toFixed(2) : null], ["Final Mean", "fpMean", data ? "$" + data.final_prices.mean.toFixed(2) : null], ["Final σ", "fpStd", data ? "$" + data.final_prices.std.toFixed(2) : null]].map(([label, , val]) => (
                  <div key={label} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "7px 0", borderBottom: "1px solid rgba(255,255,255,0.06)", fontSize: 12 }}>
                    <span style={{ color: "#94a3b8" }}>{label}</span>
                    <strong style={{ fontFamily: "'JetBrains Mono',monospace", fontWeight: 600, color: "#e2e8f0" }}>{val || "—"}</strong>
                  </div>
                ))}
              </div>
            </div>

            {/* Path chart */}
            <div style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 14, padding: 20 }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
                <div style={{ fontSize: 13, fontWeight: 600, display: "flex", alignItems: "center", gap: 8 }}>
                  <div style={{ width: 7, height: 7, borderRadius: "50%", background: "#06b6d4", boxShadow: "0 0 8px #06b6d4" }} /> Price Paths
                </div>
                <div style={{ display: "flex", gap: 14 }}>
                  {[["rgba(59,130,246,0.5)", "Paths"], ["#06b6d4", "Mean"], ["rgba(255,255,255,0.45)", "Strike K"]].map(([c, l]) => (
                    <div key={l} style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11, color: "#94a3b8" }}>
                      <div style={{ width: 18, height: 2, background: c, borderRadius: 1 }} />{l}
                    </div>
                  ))}
                </div>
              </div>
              <div style={{ height: 300 }}><PathChart data={data} payload={payload} /></div>
            </div>
          </div>

          {/* Bottom row */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
            <div style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 14, padding: 20 }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
                <div style={{ fontSize: 13, fontWeight: 600, display: "flex", alignItems: "center", gap: 8 }}>
                  <div style={{ width: 7, height: 7, borderRadius: "50%", background: "#a855f7", boxShadow: "0 0 8px #a855f7" }} /> Final Price Distribution
                </div>
                <div style={{ display: "flex", gap: 10 }}>
                  {[["#10b981", "ITM"], ["#f43f5e", "OTM"]].map(([c, l]) => (
                    <div key={l} style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11, color: "#94a3b8" }}>
                      <div style={{ width: 12, height: 12, background: c, borderRadius: 3, opacity: 0.8 }} />{l}
                    </div>
                  ))}
                </div>
              </div>
              <div style={{ height: 170 }}><DistChart data={data} payload={payload} /></div>
            </div>
            <div style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 14, padding: 20 }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
                <div style={{ fontSize: 13, fontWeight: 600, display: "flex", alignItems: "center", gap: 8 }}>
                  <div style={{ width: 7, height: 7, borderRadius: "50%", background: "#f59e0b", boxShadow: "0 0 8px #f59e0b" }} /> Convergence &amp; 95% CI
                </div>
                <span style={{ fontSize: 11, color: "#475569" }}>Price vs N</span>
              </div>
              <div style={{ height: 170 }}><CIChart data={data} /></div>
            </div>
          </div>

        </div>
      </main>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700&family=JetBrains+Mono:wght@400;500;600&display=swap');
        @keyframes blink{0%,100%{opacity:1}50%{opacity:0.3}}
        input[type=range]{-webkit-appearance:none;appearance:none;}
        input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:14px;height:14px;background:#fff;border-radius:50%;border:3px solid #3b82f6;box-shadow:0 0 10px rgba(59,130,246,0.5);cursor:pointer;}
        ::-webkit-scrollbar{width:5px;}::-webkit-scrollbar-track{background:transparent;}::-webkit-scrollbar-thumb{background:rgba(255,255,255,0.08);border-radius:3px;}
      `}</style>
    </div>
  );
}
