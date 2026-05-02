import { useState, useEffect } from "react";
import { TransformWrapper, TransformComponent } from "react-zoom-pan-pinch";

// ─── SUPABASE ────────────────────────────────────────────────────────────────
const SUPABASE_URL = "https://srcdwfepkktyekfrkztg.supabase.co";
const SUPABASE_KEY = "sb_publishable_21oB9O2WSpOF-XKP3bFr8A_0mkFQN-j";

const supabase = {
  async getItems() {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/items?select=*&order=created_at.asc`, {
      headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` }
    });
    return res.json();
  },
  async addItem(item) {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/items`, {
      method: "POST",
      headers: {
        apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}`,
        "Content-Type": "application/json", Prefer: "return=representation"
      },
      body: JSON.stringify(item)
    });
    return res.json();
  },
  async deleteItem(id) {
    await fetch(`${SUPABASE_URL}/rest/v1/items?id=eq.${id}`, {
      method: "DELETE",
      headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` }
    });
  }
};

// ─── DATA ────────────────────────────────────────────────────────────────────
// heat: חיובי = חם, שלילי = קר
// moisture: חיובי = לח, שלילי = יבש
// רביעים: חם+יבש = ימין-למעלה (אש), חם+לח = שמאל-למעלה (אוויר)
//          קר+לח = שמאל-למטה (מים), קר+יבש = ימין-למטה (אדמה)
const INITIAL_ELEMENTS = [
  { id: "fire",     name: "אש",       level: 0, heat:  3.5, moisture: -3.5, color: "#e74c3c" },
  { id: "air",      name: "אוויר",    level: 0, heat:  3.5, moisture:  3.5, color: "#e67e22" },
  { id: "water",    name: "מים",      level: 0, heat: -3.5, moisture:  3.5, color: "#2980b9" },
  { id: "earth",    name: "אדמה",     level: 0, heat: -3.5, moisture: -3.5, color: "#27ae60" },

  { id: "summer",   name: "קיץ",      level: 1, heat:  2.5, moisture: -2.0, color: "#e74c3c" },
  { id: "spring",   name: "אביב",     level: 1, heat:  2.0, moisture:  2.5, color: "#e67e22" },
  { id: "winter",   name: "חורף",     level: 1, heat: -2.5, moisture:  2.0, color: "#3498db" },
  { id: "autumn",   name: "סתיו",     level: 1, heat: -2.0, moisture: -2.5, color: "#27ae60" },

  { id: "pepper",   name: "פלפל",     level: 2, heat:  3.0, moisture: -2.5, color: "#c0392b" },
  { id: "ginger",   name: "זנגביל",   level: 2, heat:  2.5, moisture: -2.0, color: "#e74c3c" },
  { id: "honey",    name: "דבש",      level: 2, heat:  2.0, moisture:  1.5, color: "#f39c12" },
  { id: "almond",   name: "שקד",      level: 2, heat:  1.5, moisture:  2.0, color: "#d35400" },
  { id: "cucumber", name: "מלפפון",   level: 2, heat: -1.5, moisture:  2.5, color: "#2980b9" },
  { id: "barley",   name: "שעורה",    level: 2, heat: -2.0, moisture:  2.0, color: "#1a6fa8" },
  { id: "lentil",   name: "עדשים",    level: 2, heat: -2.0, moisture: -2.0, color: "#27ae60" },
  { id: "apple",    name: "תפוח",     level: 2, heat: -1.0, moisture: -1.5, color: "#229954" },
];

const LEVEL_CONFIG = [
  { label: "מזג יסוד", size: 44, minZoom: 0   },
  { label: "מזג מנחה",    size: 32, minZoom: 0   },
  { label: "מוצר מזון",  size: 40, minZoom: 0   },
];

// SVG 800×800, מרכז ב-(400,400)
// SCALE=100: דרגה 1=100px, דרגה 4=400px = בדיוק קצה המפה
// moisture חיובי = לח = שמאל (x קטן), שלילי = יבש = ימין (x גדול)
// heat חיובי = חם = למעלה (y קטן), שלילי = קר = למטה (y גדול)
const SCALE = 100;
const CX = 400, CY = 400;
const toSvg = (heat, moisture) => ({
  x: CX - moisture * SCALE,  // לח שמאלה, יבש ימינה
  y: CY - heat * SCALE,
});

function hexPoints(cx, cy, r) {
  return Array.from({ length: 6 }, (_, i) => {
    const angle = (Math.PI / 180) * (60 * i - 30);
    return `${cx + r * Math.cos(angle)},${cy + r * Math.sin(angle)}`;
  }).join(" ");
}

const labelStyle = {
  display: "block", fontSize: 11, color: "#888",
  marginBottom: 4, marginTop: 10,
};
const inputStyle = {
  width: "100%", padding: "6px 8px",
  background: "#1e2130", border: "1px solid #2a2d3a",
  borderRadius: 6, color: "#e8e3d8", fontSize: 13,
  outline: "none", boxSizing: "border-box",
};

// ─── APP ─────────────────────────────────────────────────────────────────────
const ADMIN_PASSWORD = "mizgim2024"; // ← שנה את הסיסמה לפי רצונך

export default function App() {
  const [elements, setElements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [showPasswordPrompt, setShowPasswordPrompt] = useState(false);
  const [passwordInput, setPasswordInput] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [selected, setSelected] = useState(null);
  const [zoom, setZoom] = useState(1);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [form, setForm] = useState({ name: "", level: "2", heatDir: "חם", heatVal: "1", moistureDir: "לח", moistureVal: "1" });
  const [formError, setFormError] = useState("");
  const [filterLevel, setFilterLevel] = useState(null);
  const [filterQuality, setFilterQuality] = useState(null);

  // טעינת פריטים מ-Supabase
  useEffect(() => {
    supabase.getItems().then(data => {
      if (Array.isArray(data)) setElements(data);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  // כניסת מנהל
  const handleAdminLogin = () => {
    if (passwordInput === ADMIN_PASSWORD) {
      setIsAdmin(true);
      setShowPasswordPrompt(false);
      setPasswordInput("");
      setPasswordError("");
    } else {
      setPasswordError("סיסמה שגויה");
    }
  };

  // המרה לערכי heat/moisture
  const formToHeat = () => form.heatDir === "חם" ? parseFloat(form.heatVal) : -parseFloat(form.heatVal);
  const formToMoisture = () => form.moistureDir === "לח" ? parseFloat(form.moistureVal) : -parseFloat(form.moistureVal);

  // ── הוספת פריט ──
  const handleAdd = async () => {
    if (!form.name.trim()) {
      setFormError("נא להזין שם פריט");
      return;
    }
    const newEl = {
      name: form.name.trim(),
      level: parseInt(form.level),
      heat: formToHeat(),
      moisture: formToMoisture(),
      color: ["#8e44ad", "#16a085", "#2c3e50"][parseInt(form.level)] || "#888",
    };
    const result = await supabase.addItem(newEl);
    if (Array.isArray(result) && result[0]) {
      setElements(prev => [...prev, result[0]]);
    }
    setForm({ name: "", level: "2", heatDir: "חם", heatVal: "1", moistureDir: "לח", moistureVal: "1" });
    setFormError("");
  };

  // ── מחיקת פריט ──
  const handleDelete = async (id) => {
    await supabase.deleteItem(id);
    setElements(prev => prev.filter(e => e.id !== id));
    if (selected?.id === id) setSelected(null);
  };

  // ── אלמנטים גלויים לפי זום, סוג, ואיכות ──
  const visibleElements = elements.filter(el => {
    if (zoom < LEVEL_CONFIG[el.level].minZoom) return false;
    if (filterLevel !== null && el.level !== filterLevel) return false;
    if (filterQuality === "חם"  && el.heat <= 0) return false;
    if (filterQuality === "קר"  && el.heat >= 0) return false;
    if (filterQuality === "לח"  && el.moisture <= 0) return false;
    if (filterQuality === "יבש" && el.moisture >= 0) return false;
    return true;
  });

  // מסך טעינה
  if (loading) return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "center",
      height: "100vh", background: "#121522", color: "#e8e3d8", fontSize: 18, direction: "rtl" }}>
      ⏳ טוען נתונים...
    </div>
  );

  return (
    <div style={{
      display: "flex", height: "100vh",
      fontFamily: "'Segoe UI', Tahoma, sans-serif",
      background: "#121522", color: "#e8e3d8",
      direction: "rtl", overflow: "hidden",
    }}>

      {/* ══ חלון סיסמת מנהל ══ */}
      {showPasswordPrompt && (
        <div style={{
          position: "fixed", inset: 0, background: "#000000aa",
          display: "flex", alignItems: "center", justifyContent: "center", zIndex: 100,
        }}>
          <div style={{
            background: "#1a1d27", border: "1px solid #2a2d3a",
            borderRadius: 12, padding: 28, minWidth: 280, direction: "rtl",
          }}>
            <div style={{ fontWeight: 700, fontSize: 16, marginBottom: 16, color: "#f0e8d0" }}>כניסת מנהל</div>
            <input
              type="password" placeholder="סיסמה"
              value={passwordInput}
              onChange={e => setPasswordInput(e.target.value)}
              onKeyDown={e => e.key === "Enter" && handleAdminLogin()}
              style={{ ...inputStyle, marginBottom: 8 }}
              autoFocus
            />
            {passwordError && <div style={{ color: "#e74c3c", fontSize: 12, marginBottom: 8 }}>{passwordError}</div>}
            <div style={{ display: "flex", gap: 8 }}>
              <button onClick={handleAdminLogin} style={{
                flex: 1, padding: "8px 0", background: "#8e44ad", border: "none",
                borderRadius: 7, color: "#fff", cursor: "pointer", fontSize: 13,
              }}>כניסה</button>
              <button onClick={() => { setShowPasswordPrompt(false); setPasswordInput(""); setPasswordError(""); }} style={{
                flex: 1, padding: "8px 0", background: "transparent", border: "1px solid #2a2d3a",
                borderRadius: 7, color: "#888", cursor: "pointer", fontSize: 13,
              }}>ביטול</button>
            </div>
          </div>
        </div>
      )}

      {/* ══ SIDEBAR ══ */}
      <aside style={{
        width: sidebarOpen ? 300 : 0,
        minWidth: sidebarOpen ? 300 : 0,
        transition: "all 0.3s ease",
        overflow: "hidden",
        background: "#1a1d27",
        borderLeft: "1px solid #2a2d3a",
        display: "flex", flexDirection: "column",
      }}>
        <div style={{ padding: "20px 16px", overflowY: "auto", flex: 1 }}>

          <h2 style={{ margin: "0 0 4px", fontSize: 18, fontWeight: 700, color: "#f0e8d0" }}>
            מפת המזגים והדרגות
          </h2>
          <p style={{ margin: "0 0 8px", fontSize: 12, color: "#888", lineHeight: 1.5 }}>
            רפואה עתיקה — מיפוי איכויות המזון
          </p>

          {/* כפתור מנהל */}
          {!isAdmin ? (
            <button onClick={() => setShowPasswordPrompt(true)} style={{
              marginBottom: 16, padding: "5px 12px", background: "transparent",
              border: "1px solid #2a2d3a", borderRadius: 6, color: "#555",
              cursor: "pointer", fontSize: 11, fontFamily: "'Segoe UI', Tahoma, sans-serif",
            }}>🔒 כניסת מנהל</button>
          ) : (
            <div style={{ marginBottom: 16, display: "flex", alignItems: "center", gap: 8 }}>
              <span style={{ fontSize: 11, color: "#8e44ad" }}>✓ מצב מנהל פעיל</span>
              <button onClick={() => setIsAdmin(false)} style={{
                padding: "3px 8px", background: "transparent", border: "1px solid #2a2d3a",
                borderRadius: 5, color: "#555", cursor: "pointer", fontSize: 10,
                fontFamily: "'Segoe UI', Tahoma, sans-serif",
              }}>יציאה</button>
            </div>
          )}

          {/* מקרא */}
          <div style={{
            background: "#12151f", borderRadius: 8,
            padding: "10px 12px", marginBottom: 16,
            fontSize: 12, color: "#aaa",
          }}>
            <div style={{ marginBottom: 8, fontWeight: 600, color: "#d4c9b0" }}>סמלים במפה:</div>
            {[
              { shape: "hex",    label: "אלמנט בסיס (משושה)" },
              { shape: "square", label: "קטגוריה (ריבוע)" },
              { shape: "circle", label: "מוצר מזון (עיגול)" },
            ].map(({ shape, label }) => (
              <div key={shape} style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
                <svg width={18} height={18}>
                  {shape === "hex" && <polygon points={hexPoints(9, 9, 7)} fill="#888" />}
                  {shape === "square" && <rect x={2} y={2} width={14} height={14} rx={2} fill="#888" />}
                  {shape === "circle" && <circle cx={9} cy={9} r={7} fill="#888" />}
                </svg>
                <span>{label}</span>
              </div>
            ))}
          </div>

          {/* סינון לפי סוג */}
          <div style={{ background: "#12151f", borderRadius: 8, padding: "10px 12px", marginBottom: 16, fontSize: 12 }}>
            <div style={{ marginBottom: 8, fontWeight: 600, color: "#d4c9b0" }}>סינון תצוגה:</div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {[{ label: "הכל", value: null }, { label: "מזג יסוד", value: 0 }, { label: "מזג מנחה", value: 1 }, { label: "מוצר מזון", value: 2 }].map(opt => (
                <button key={String(opt.value)} onClick={() => setFilterLevel(opt.value)} style={{
                  padding: "5px 12px", borderRadius: 20, border: "1px solid",
                  borderColor: filterLevel === opt.value ? "#8e44ad" : "#2a2d3a",
                  background: filterLevel === opt.value ? "#8e44ad22" : "transparent",
                  color: filterLevel === opt.value ? "#c39bd3" : "#888",
                  cursor: "pointer", fontSize: 12, fontFamily: "'Segoe UI', Tahoma, sans-serif", transition: "all 0.15s",
                }}>
                  {opt.label}{opt.value !== null && <span style={{ marginRight: 4, color: "#555" }}>({elements.filter(e => e.level === opt.value).length})</span>}
                </button>
              ))}
            </div>
          </div>

          {/* סינון לפי איכות */}
          <div style={{ background: "#12151f", borderRadius: 8, padding: "10px 12px", marginBottom: 16, fontSize: 12 }}>
            <div style={{ marginBottom: 8, fontWeight: 600, color: "#d4c9b0" }}>סינון לפי איכות:</div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {[
                { label: "הכל", value: null, color: "#888" },
                { label: "חם",  value: "חם",  color: "#e74c3c" },
                { label: "קר",  value: "קר",  color: "#2980b9" },
                { label: "לח",  value: "לח",  color: "#2980b9" },
                { label: "יבש", value: "יבש", color: "#e67e22" },
              ].map(opt => (
                <button key={String(opt.value)} onClick={() => setFilterQuality(opt.value)} style={{
                  padding: "5px 12px", borderRadius: 20, border: "1px solid",
                  borderColor: filterQuality === opt.value ? opt.color : "#2a2d3a",
                  background: filterQuality === opt.value ? `${opt.color}22` : "transparent",
                  color: filterQuality === opt.value ? opt.color : "#888",
                  cursor: "pointer", fontSize: 12, fontFamily: "'Segoe UI', Tahoma, sans-serif", transition: "all 0.15s",
                }}>{opt.label}</button>
              ))}
            </div>
          </div>

          {/* טופס הוספה — למנהל בלבד */}
          {isAdmin && <div style={{
            background: "#12151f", borderRadius: 10,
            padding: "14px 12px", marginBottom: 16,
          }}>
            <div style={{ fontWeight: 600, fontSize: 13, color: "#d4c9b0", marginBottom: 12 }}>
              הוסף פריט למפה
            </div>

            <label style={labelStyle}>שם הפריט</label>
            <input
              style={inputStyle}
              value={form.name}
              placeholder="למשל: כמון"
              onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
              onKeyDown={e => e.key === "Enter" && handleAdd()}
            />

            <label style={labelStyle}>סוג הפריט</label>
            <select
              style={inputStyle}
              value={form.level}
              onChange={e => setForm(f => ({ ...f, level: e.target.value }))}
            >
              {LEVEL_CONFIG.map((c, i) => (
                <option key={i} value={i}>{c.label}</option>
              ))}
            </select>

            {/* חום / קור */}
            <label style={labelStyle}>ציר חום / קור</label>
            <div style={{ display: "flex", gap: 6, marginBottom: 6 }}>
              {["חם", "קר"].map(dir => (
                <button key={dir} onClick={() => setForm(f => ({ ...f, heatDir: dir }))}
                  style={{
                    flex: 1, padding: "5px 0", borderRadius: 6, border: "1px solid",
                    borderColor: form.heatDir === dir ? (dir === "חם" ? "#e74c3c" : "#2980b9") : "#2a2d3a",
                    background: form.heatDir === dir ? (dir === "חם" ? "#e74c3c22" : "#2980b922") : "transparent",
                    color: form.heatDir === dir ? (dir === "חם" ? "#e74c3c" : "#2980b9") : "#888",
                    cursor: "pointer", fontSize: 13, fontFamily: "'Segoe UI', Tahoma, sans-serif",
                  }}>{dir}</button>
              ))}
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span style={{ fontSize: 11, color: "#666", minWidth: 30 }}>דרגה</span>
              <input type="range" min="1" max="4" step="0.5" value={form.heatVal}
                style={{ flex: 1, accentColor: form.heatDir === "חם" ? "#e74c3c" : "#2980b9" }}
                onChange={e => setForm(f => ({ ...f, heatVal: e.target.value }))} />
              <span style={{ fontSize: 13, fontWeight: "bold", minWidth: 20,
                color: form.heatDir === "חם" ? "#ffffff" : "#2980b9" }}>{form.heatVal}</span>
            </div>

            {/* לח / יבש */}
            <label style={{ ...labelStyle, marginTop: 14 }}>ציר לח / יבש</label>
            <div style={{ display: "flex", gap: 6, marginBottom: 6 }}>
              {["לח", "יבש"].map(dir => (
                <button key={dir} onClick={() => setForm(f => ({ ...f, moistureDir: dir }))}
                  style={{
                    flex: 1, padding: "5px 0", borderRadius: 6, border: "1px solid",
                    borderColor: form.moistureDir === dir ? (dir === "לח" ? "#2980b9" : "#e67e22") : "#2a2d3a",
                    background: form.moistureDir === dir ? (dir === "לח" ? "#2980b922" : "#e67e2222") : "transparent",
                    color: form.moistureDir === dir ? (dir === "לח" ? "#2980b9" : "#e67e22") : "#888",
                    cursor: "pointer", fontSize: 13, fontFamily: "'Segoe UI', Tahoma, sans-serif",
                  }}>{dir}</button>
              ))}
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span style={{ fontSize: 11, color: "#666", minWidth: 30 }}>דרגה</span>
              <input type="range" min="1" max="4" step="0.5" value={form.moistureVal}
                style={{ flex: 1, accentColor: form.moistureDir === "לח" ? "#2980b9" : "#e67e22" }}
                onChange={e => setForm(f => ({ ...f, moistureVal: e.target.value }))} />
              <span style={{ fontSize: 13, fontWeight: "bold", minWidth: 20,
                color: form.moistureDir === "לח" ? "#2980b9" : "#e67e22" }}>{form.moistureVal}</span>
            </div>

            {formError && (
              <p style={{ color: "#e74c3c", fontSize: 12, margin: "8px 0 0" }}>{formError}</p>
            )}

            <button
              onClick={handleAdd}
              style={{
                marginTop: 12, width: "100%", padding: "9px 0",
                background: "linear-gradient(135deg, #8e44ad, #3498db)",
                border: "none", borderRadius: 7,
                color: "#fff", fontSize: 13, fontWeight: 600, cursor: "pointer",
              }}
            >
              + הוסף למפה
            </button>
          </div>}

          {/* רשימת פריטים */}
          <div style={{ fontWeight: 600, fontSize: 13, color: "#d4c9b0", marginBottom: 8 }}>
            פריטים במפה ({elements.length})
          </div>
          {elements.map(el => (
            <div
              key={el.id}
              onClick={() => setSelected(selected?.id === el.id ? null : el)}
              style={{
                display: "flex", alignItems: "center", gap: 8,
                padding: "6px 8px", borderRadius: 6, marginBottom: 3,
                background: selected?.id === el.id ? "#252836" : "transparent",
                cursor: "pointer", transition: "background 0.15s",
              }}
            >
              <div style={{
                width: 10, height: 10, borderRadius: "50%",
                background: el.color, flexShrink: 0,
              }} />
              <span style={{ fontSize: 12, flex: 1 }}>{el.name}</span>
              <span style={{ fontSize: 10, color: "#555" }}>
                {LEVEL_CONFIG[el.level]?.label}
              </span>
              {isAdmin && <button
                onClick={e => { e.stopPropagation(); handleDelete(el.id); }}
                style={{
                  background: "none", border: "none",
                  color: "#e74c3c", cursor: "pointer",
                  fontSize: 16, padding: "0 2px", lineHeight: 1,
                }}
              >×</button>}
            </div>
          ))}
        </div>
      </aside>

      {/* ══ כפתור פתיחת/סגירת סרגל — צמוד לקצה השמאלי של החלונית ══ */}
      <button
        onClick={() => setSidebarOpen(s => !s)}
        style={{
          position: "absolute",
          right: sidebarOpen ? 300 : 0,
          top: "50%", transform: "translateY(-50%)",
          zIndex: 20, background: "#1a1d27",
          border: "1px solid #2a2d3a",
          color: "#aaa",
          padding: "10px 6px", cursor: "pointer",
          borderRadius: "6px 0 0 6px",
          fontSize: 12,
          transition: "right 0.3s",
        }}
      >
        {sidebarOpen ? "▶" : "◀"}
      </button>

      {/* ══ אזור המפה ══ */}
      <main style={{ flex: 1, position: "relative", overflow: "hidden" }}>

        {/* כפתורי זום */}
        <div style={{
          position: "absolute", top: 16, right: 16,
          zIndex: 10, display: "flex", flexDirection: "column", gap: 6,
        }}>
          {[
            { label: "＋", tip: "zoomIn" },
            { label: "－", tip: "zoomOut" },
            { label: "⌂",  tip: "reset" },
          ].map(b => (
            <button
              key={b.tip}
              id={`btn-${b.tip}`}
              style={{
                width: 36, height: 36, background: "#1a1d27",
                border: "1px solid #2a2d3a", color: "#ccc",
                borderRadius: 8, cursor: "pointer", fontSize: 18, lineHeight: 1,
              }}
            >{b.label}</button>
          ))}
        </div>

        {/* תג זום */}
        <div style={{
          position: "absolute", bottom: 16, right: 16, zIndex: 10,
          background: "#1a1d27", border: "1px solid #2a2d3a",
          borderRadius: 8, padding: "6px 12px", fontSize: 12, color: "#888",
        }}>
          זום: ×{zoom.toFixed(1)}
        </div>

        {/* פאנל פריט נבחר */}
        {selected && (
          <div style={{
            position: "absolute", bottom: 16,
            left: sidebarOpen ? 316 : 16,
            zIndex: 10, background: "#1a1d27",
            border: `1px solid ${selected.color}`,
            borderRadius: 10, padding: "10px 16px", minWidth: 220,
            boxShadow: `0 0 20px ${selected.color}55`,
          }}>
            <div style={{ fontWeight: 700, fontSize: 16, color: selected.color, marginBottom: 4 }}>
              {selected.name}
            </div>
            <div style={{ fontSize: 12, color: "#aaa", marginBottom: 4 }}>
              {LEVEL_CONFIG[selected.level]?.label}
            </div>
            <div style={{ fontSize: 12, color: "#888" }}>
              {selected.heat > 0
                ? `חם דרגה ${selected.heat}`
                : selected.heat < 0
                ? `קר דרגה ${Math.abs(selected.heat)}`
                : "ניטרלי בחום"}
              {" | "}
              {selected.moisture > 0
                ? `לח דרגה ${selected.moisture}`
                : selected.moisture < 0
                ? `יבש דרגה ${Math.abs(selected.moisture)}`
                : "ניטרלי בלחות"}
            </div>
          </div>
        )}

        <TransformWrapper
          initialScale={1}
          minScale={0.4}
          maxScale={6}
          centerOnInit={true}
          onTransformed={(_, state) => setZoom(state.scale)}
        >
          {({ zoomIn, zoomOut, resetTransform }) => {
            // חיבור כפתורי הזום
            setTimeout(() => {
              const bi = document.getElementById("btn-zoomIn");
              const bo = document.getElementById("btn-zoomOut");
              const br = document.getElementById("btn-reset");
              if (bi) bi.onclick = () => zoomIn();
              if (bo) bo.onclick = () => zoomOut();
              if (br) br.onclick = () => resetTransform();
            }, 0);

            return (
              <TransformComponent wrapperStyle={{ width: "100%", height: "100%" }}>
                <svg
                  viewBox="-100 -70 1200 940"
                  width={1200} height={940}
                  style={{ display: "block", cursor: "grab" }}
                >
                  {/* ── רקע ── */}
                  <rect width="800" height="800" fill="#ffffff" />

                  {/* ── צבעי רביעים ──
                      אש  = חם+יבש  = ימין-למעלה  (x>400, y<400)
                      אוויר = חם+לח = שמאל-למעלה  (x<400, y<400)
                      מים = קר+לח   = שמאל-למטה   (x<400, y>400)
                      אדמה = קר+יבש = ימין-למטה   (x>400, y>400)
                  ── */}
                  <rect x={400} y={0}   width={400} height={400} fill="#f1d039" fillOpacity="0.2" />  {/* אש: ימין-למעלה */}
                  <rect x={0}   y={0}   width={400} height={400} fill="#f11919" fillOpacity="0.2" />  {/* אוויר: שמאל-למעלה */}
                  <rect x={0}   y={400} width={400} height={400} fill="#197ec1" fillOpacity="0.2" />  {/* מים: שמאל-למטה */}
                  <rect x={400} y={400} width={400} height={400} fill="#533c14" fillOpacity="0.2" />  {/* אדמה: ימין-למטה */}

                  {/* ── מסגרות רביעים ── */}
                  <rect x={400} y={0}   width={400} height={400} fill="none" stroke="#f1d039" strokeWidth="2" />
                  <rect x={0}   y={0}   width={400} height={400} fill="none" stroke="#f11919" strokeWidth="2" />
                  <rect x={0}   y={400} width={400} height={400} fill="none" stroke="#197ec1" strokeWidth="2" />
                  <rect x={400} y={400} width={400} height={400} fill="none" stroke="#533c14" strokeWidth="2" />

                  {/* ── רשת דרגות — קווים ב-1,2,3 (4 = קצה המפה) ── */}
                  {[1, 2, 3].map(i => (
                    <g key={`grid${i}`}>
                      {/* קווים אנכיים — ציר לח/יבש */}
                      <line x1={CX + i * SCALE} y1={0} x2={CX + i * SCALE} y2={800}
                        stroke="#fff" strokeWidth="0.5" strokeOpacity="0.12" strokeDasharray="4 6" />
                      <line x1={CX - i * SCALE} y1={0} x2={CX - i * SCALE} y2={800}
                        stroke="#fff" strokeWidth="0.5" strokeOpacity="0.12" strokeDasharray="4 6" />
                      {/* קווים אופקיים — ציר חם/קר */}
                      <line x1={0} y1={CY + i * SCALE} x2={800} y2={CY + i * SCALE}
                        stroke="#fff" strokeWidth="0.5" strokeOpacity="0.12" strokeDasharray="4 6" />
                      <line x1={0} y1={CY - i * SCALE} x2={800} y2={CY - i * SCALE}
                        stroke="#fff" strokeWidth="0.5" strokeOpacity="0.12" strokeDasharray="4 6" />
                    </g>
                  ))}

                  {/* ── סימוני דרגות על הצירים ── */}
                  {[1, 2, 3, 4].map(i => (
                    <g key={`tick${i}`}>
                      {/* ציר X — יבש (ימין) */}
                      <line x1={CX + i*SCALE} y1={CY-6} x2={CX + i*SCALE} y2={CY+6} stroke="#e67e22" strokeWidth="1.5" strokeOpacity="0.6" />
                      <text x={CX + i*SCALE} y={CY + 18} textAnchor="middle" fontSize="11" fill="#e67e22" fillOpacity="0.7" fontFamily="monospace">{i}</text>

                      {/* ציר X — לח (שמאל) */}
                      <line x1={CX - i*SCALE} y1={CY-6} x2={CX - i*SCALE} y2={CY+6} stroke="#2980b9" strokeWidth="1.5" strokeOpacity="0.6" />
                      <text x={CX - i*SCALE} y={CY + 18} textAnchor="middle" fontSize="11" fill="#2980b9" fillOpacity="0.7" fontFamily="monospace">{i}</text>

                      {/* ציר Y — חם (למעלה) */}
                      <line x1={CX-6} y1={CY - i*SCALE} x2={CX+6} y2={CY - i*SCALE} stroke="#e74c3c" strokeWidth="1.5" strokeOpacity="0.6" />
                      <text x={CX + 14} y={CY - i*SCALE + 4} textAnchor="start" fontSize="11" fill="#e74c3c" fillOpacity="0.7" fontFamily="monospace">{i}</text>

                      {/* ציר Y — קר (למטה) */}
                      <line x1={CX-6} y1={CY + i*SCALE} x2={CX+6} y2={CY + i*SCALE} stroke="#2980b9" strokeWidth="1.5" strokeOpacity="0.6" />
                      <text x={CX + 14} y={CY + i*SCALE + 4} textAnchor="start" fontSize="11" fill="#2980b9" fillOpacity="0.7" fontFamily="monospace">{i}</text>
                    </g>
                  ))}

                  {/* נקודת אפס במרכז */}
                  <text x={CX + 10} y={CY + 16} textAnchor="start" fontSize="11" fill="#fff" fillOpacity="0.3" fontFamily="monospace">0</text>

                  {/* ── צירים ראשיים ── */}
                  <line x1={0} y1={CY} x2={800} y2={CY} stroke="#fff" strokeWidth="1.5" strokeOpacity="0.15" />
                  <line x1={CX} y1={0} x2={CX} y2={800} stroke="#fff" strokeWidth="1.5" strokeOpacity="0.15" />

                  {/* ── תוויות צירים — מחוץ למפה ── */}
                  <text x={CX} y={-28} textAnchor="middle" fontSize="28" fontWeight="bold" fill="#ffffff" fillOpacity="0.9" fontFamily="Segoe UI">חם</text>
                  <text x={CX} y={840} textAnchor="middle" fontSize="28" fontWeight="bold" fill="#ffffff" fillOpacity="0.9" fontFamily="Segoe UI">קר</text>
                  <text x={-60} y={CY + 10} textAnchor="middle" fontSize="28" fontWeight="bold" fill="#ffffff" fillOpacity="0.9" fontFamily="Segoe UI">לח</text>
                  <text x={860} y={CY + 10} textAnchor="middle" fontSize="28" fontWeight="bold" fill="#ffffff" fillOpacity="0.9" fontFamily="Segoe UI">יבש</text>

                  {/* ── שמות יסודות — קרוב למרכז, לפי מערכת הצירים הנכונה ── */}
                  {/* אש = חם+יבש = ימין-למעלה */}
                  <text x={510} y={370} textAnchor="middle" fontSize="20" fontWeight="bold" fill="#e74c3c" fillOpacity="0.8" fontFamily="Segoe UI">🔥 אש</text>
                  {/* אוויר = חם+לח = שמאל-למעלה */}
                  <text x={290} y={370} textAnchor="middle" fontSize="20" fontWeight="bold" fill="#e67e22" fillOpacity="0.8" fontFamily="Segoe UI">💨 אוויר</text>
                  {/* מים = קר+לח = שמאל-למטה */}
                  <text x={290} y={440} textAnchor="middle" fontSize="20" fontWeight="bold" fill="#2980b9" fillOpacity="0.8" fontFamily="Segoe UI">💧 מים</text>
                  {/* אדמה = קר+יבש = ימין-למטה */}
                  <text x={510} y={440} textAnchor="middle" fontSize="20" fontWeight="bold" fill="#27ae60" fillOpacity="0.8" fontFamily="Segoe UI">🌿 אדמה</text>

                  {/* ── אלמנטים ── */}
                  {visibleElements.map(el => {
                    const cfg = LEVEL_CONFIG[el.level];
                    const pos = toSvg(el.heat, el.moisture);
                    const r = cfg.size / 2;
                    const isSelected = selected?.id === el.id;

                    return (
                      <g
                        key={el.id}
                        style={{ cursor: "pointer" }}
                        onClick={() => setSelected(selected?.id === el.id ? null : el)}
                      >
                        {/* הילה לנבחר */}
                        {isSelected && (
                          <circle cx={pos.x} cy={pos.y} r={r + 10}
                            fill="none" stroke={el.color} strokeWidth="2" strokeOpacity="0.4">
                            <animate attributeName="r" values={`${r+8};${r+14};${r+8}`} dur="2s" repeatCount="indefinite" />
                            <animate attributeName="stroke-opacity" values="0.4;0.1;0.4" dur="2s" repeatCount="indefinite" />
                          </circle>
                        )}

                        {/* צורה לפי רמה */}
                        {el.level === 0 && (
                          <polygon
                            points={hexPoints(pos.x, pos.y, r)}
                            fill={el.color} fillOpacity="0.9"
                            stroke="#fff" strokeWidth="1.5" strokeOpacity="0.3"
                          />
                        )}
                        {el.level === 1 && (
                          <rect
                            x={pos.x - r * 0.85} y={pos.y - r * 0.85}
                            width={r * 1.7} height={r * 1.7}
                            rx={3}
                            fill={el.color} fillOpacity="0.85"
                            stroke="#fff" strokeWidth="1" strokeOpacity="0.3"
                          />
                        )}
                        {el.level === 2 && (
                          <circle
                            cx={pos.x} cy={pos.y} r={r}
                            fill={el.color} fillOpacity="0.85"
                            stroke="#fff" strokeWidth="1" strokeOpacity="0.3"
                          />
                        )}

                        {/* שם — בתוך הצורה, בלבן */}
                        <text
                          x={pos.x} y={pos.y + 4}
                          textAnchor="middle"
                          fontSize={cfg.size * 0.28}
                          fill="#ffffff"
                          fontFamily="Segoe UI"
                          fontWeight="bold"
                          style={{ pointerEvents: "none" }}
                        >
                          {el.name}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </TransformComponent>
            );
          }}
        </TransformWrapper>
      </main>
    </div>
  );
}
