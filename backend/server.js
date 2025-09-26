// backend/server.js
const express = require("express");
const cors = require("cors");
const bodyParser = require("body-parser");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const fs = require("fs");
const path = require("path");

const app = express();
const PORT = 5000;
const SECRET_KEY = "replace_with_a_real_secret_in_prod";

app.use(cors());
app.use(bodyParser.json());

// persistence file
const OUTPUT_DIR = path.join(__dirname, "output");
if (!fs.existsSync(OUTPUT_DIR)) fs.mkdirSync(OUTPUT_DIR, { recursive: true });
const TIMETABLE_FILE = path.join(OUTPUT_DIR, "timetable.json");

// ---------- sample users (replace with DB later) ----------
/*
 usernames:
   admin / admin123  -> role: admin
   alice / alice123  -> role: teacher (teacherName: "Alice")
   bob   / bob123    -> role: teacher (teacherName: "Bob")
   carol / carol123  -> role: teacher (teacherName: "Carol")
   student / student123 -> role: student
*/
const users = [
  { username: "admin", password: bcrypt.hashSync("admin123", 8), role: "admin" },
  { username: "alice", password: bcrypt.hashSync("alice123", 8), role: "teacher", teacherName: "Alice" },
  { username: "bob", password: bcrypt.hashSync("bob123", 8), role: "teacher", teacherName: "Bob" },
  { username: "carol", password: bcrypt.hashSync("carol123", 8), role: "teacher", teacherName: "Carol" },
  { username: "student", password: bcrypt.hashSync("student123", 8), role: "student" },
];

// ---------- helper: load/save timetable ----------
function saveTimetable(timetable) {
  fs.writeFileSync(TIMETABLE_FILE, JSON.stringify(timetable, null, 2), "utf-8");
}
function loadTimetable() {
  if (!fs.existsSync(TIMETABLE_FILE)) return null;
  try {
    return JSON.parse(fs.readFileSync(TIMETABLE_FILE, "utf-8"));
  } catch (e) {
    return null;
  }
}

// ---------- auth helpers ----------
function createToken(payload) {
  return jwt.sign(payload, SECRET_KEY, { expiresIn: "4h" });
}
function verifyToken(token) {
  try {
    return jwt.verify(token, SECRET_KEY);
  } catch (e) {
    return null;
  }
}
function authMiddleware(req, res, next) {
  const auth = req.headers.authorization;
  if (!auth) return res.status(401).json({ message: "No token" });
  const token = auth.split(" ")[1];
  const payload = verifyToken(token);
  if (!payload) return res.status(401).json({ message: "Invalid token" });
  req.user = payload; // { username, role, teacherName? }
  next();
}

// ---------- ROUTES ----------

// login
app.post("/login", (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password) return res.status(400).json({ message: "username & password required" });

  const user = users.find(u => u.username === username);
  if (!user) return res.status(401).json({ message: "Invalid credentials" });
  if (!bcrypt.compareSync(password, user.password)) return res.status(401).json({ message: "Invalid credentials" });

  // include teacherName if present
  const payload = { username: user.username, role: user.role };
  if (user.teacherName) payload.teacherName = user.teacherName;

  const token = createToken(payload);
  return res.json({ token, role: user.role, username: user.username, teacherName: user.teacherName || null });
});

// Admin-only: generate timetable
// Body: { subjects: [ { name, teacher, hours } ] }
// Generates 5 days x 6 periods grid, persist to file
app.post("/generate", authMiddleware, (req, res) => {
  if (req.user.role !== "admin") return res.status(403).json({ message: "Only admin can generate" });

  const subjects = req.body.subjects;
  if (!Array.isArray(subjects)) return res.status(400).json({ message: "subjects array required" });

  const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
  const periodsPerDay = 6;

  // expand subjects into slot list
  const slots = [];
  subjects.forEach(s => {
    const hours = Number(s.hours) || 0;
    for (let i = 0; i < hours; i++) {
      slots.push({ subject: s.name, teacher: s.teacher });
    }
  });

  // shuffle and fill grid sequentially
  for (let i = slots.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [slots[i], slots[j]] = [slots[j], slots[i]];
  }

  const timetable = [];
  let idx = 0;
  for (let d = 0; d < days.length; d++) {
    const periods = [];
    for (let p = 0; p < periodsPerDay; p++) {
      if (idx < slots.length) {
        const s = slots[idx++];
        periods.push({ subject: s.subject, teacher: s.teacher, room: `Room-${100 + Math.floor(Math.random()*100)}` });
      } else {
        periods.push({ subject: "Free", teacher: "-", room: "-" });
      }
    }
    timetable.push({ day: days[d], periods });
  }

  saveTimetable(timetable);
  return res.json({ status: "success", timetable });
});

// get timetable — returns grid, but if role=teacher, non-matching teacher slots replaced by Free (so teacher sees only their schedule)
app.get("/timetable", authMiddleware, (req, res) => {
  const table = loadTimetable();
  if (!table) return res.status(404).json({ message: "No timetable found. Admin must generate first." });

  if (req.user.role === "teacher") {
    const teacherName = req.user.teacherName || null;
    // create filtered copy
    const filtered = table.map(day => {
      const periods = day.periods.map(slot => {
        if (slot.teacher && teacherName && slot.teacher.toLowerCase() === teacherName.toLowerCase()) return slot;
        return { subject: "Free", teacher: "-", room: "-" };
      });
      return { day: day.day, periods };
    });
    return res.json({ status: "success", timetable: filtered, role: "teacher" });
  }

  // admin or student => full timetable
  return res.json({ status: "success", timetable: table, role: req.user.role });
});

// update a single cell — admin only
// Body: { dayIndex, periodIndex, subject, teacher, room }
app.post("/update_cell", authMiddleware, (req, res) => {
  if (req.user.role !== "admin") return res.status(403).json({ message: "Only admin can update timetable" });

  const { dayIndex, periodIndex, subject, teacher, room } = req.body || {};
  const table = loadTimetable();
  if (!table) return res.status(404).json({ message: "No timetable to update" });

  if (typeof dayIndex !== "number" || typeof periodIndex !== "number") {
    return res.status(400).json({ message: "dayIndex and periodIndex must be numbers" });
  }
  if (!table[dayIndex] || !table[dayIndex].periods[periodIndex]) return res.status(400).json({ message: "Invalid indices" });

  table[dayIndex].periods[periodIndex] = {
    subject: subject || "Free",
    teacher: teacher || "-",
    room: room || "-"
  };

  saveTimetable(table);
  return res.json({ status: "success", timetable: table });
});

// small health route
app.get("/", (req, res) => res.json({ status: "ok", message: "Timetable backend running" }));

app.listen(PORT, () => console.log(`✅ Backend running: http://localhost:${PORT}`));
