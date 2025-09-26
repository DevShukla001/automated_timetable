// src/Timetable.jsx
import React, { useEffect, useState } from "react";

const API = "http://localhost:5000";

function Timetable({ token, role, teacherName }) {
  const [timetable, setTimetable] = useState(null);
  const [loading, setLoading] = useState(false);
  const [editing, setEditing] = useState(null); // {dayIndex, periodIndex, subject, teacher, room}

  useEffect(() => {
    fetchTimetable();
    // eslint-disable-next-line
  }, []);

  async function fetchTimetable() {
    setLoading(true);
    try {
      const res = await fetch(`${API}/timetable`, { headers: { Authorization: `Bearer ${token}` } });
      if (!res.ok) {
        const err = await res.json();
        alert(err.message || "Failed to load");
        setLoading(false);
        return;
      }
      const data = await res.json();
      setTimetable(data.timetable);
    } catch (e) {
      console.error(e);
      alert("Failed to load timetable");
    } finally {
      setLoading(false);
    }
  }

  async function handleGenerate() {
    // quick sample subjects prompt — you can add a proper form later
    const json = prompt("Enter subjects JSON array (name, teacher, hours)", `[
  {"name":"Math","teacher":"Alice","hours":4},
  {"name":"Physics","teacher":"Bob","hours":3},
  {"name":"Chemistry","teacher":"Carol","hours":2}
]`);
    if (!json) return;
    let subjects;
    try { subjects = JSON.parse(json); } catch { alert("Invalid JSON"); return; }

    setLoading(true);
    try {
      const res = await fetch(`${API}/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ subjects }),
      });
      const data = await res.json();
      if (data.status === "success") setTimetable(data.timetable);
      else alert(data.message || "Generate failed");
    } catch (e) {
      console.error(e);
      alert("Generate failed");
    } finally { setLoading(false); }
  }

  function openEdit(d, p) {
    if (role !== "admin") return;
    const slot = timetable[d].periods[p];
    setEditing({ dayIndex: d, periodIndex: p, subject: slot.subject, teacher: slot.teacher === "-" ? "" : slot.teacher, room: slot.room === "-" ? "" : slot.room });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function saveEdit() {
    if (!editing) return;
    setLoading(true);
    try {
      const res = await fetch(`${API}/update_cell`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          dayIndex: editing.dayIndex,
          periodIndex: editing.periodIndex,
          subject: editing.subject,
          teacher: editing.teacher,
          room: editing.room
        })
      });
      const data = await res.json();
      if (data.status === "success") {
        setTimetable(data.timetable);
        setEditing(null);
      } else {
        alert(data.message || "Update failed");
      }
    } catch (e) {
      console.error(e);
      alert("Update failed");
    } finally {
      setLoading(false);
    }
  }

  // assign a color for a subject (cached)
  const colorCache = {};
  function colorFor(subject) {
    if (!subject) return "#999";
    if (subject === "Free") return "#e5e7eb";
    if (!colorCache[subject]) {
      const hue = Math.floor(Math.random() * 360);
      colorCache[subject] = `hsl(${hue} 70% 45%)`;
    }
    return colorCache[subject];
  }

  return (
    <div className="page">
      <header>
        <h1>📅 Timetable</h1>
        <div className="controls">
          {role === "admin" && <button className="primary" onClick={handleGenerate}>{loading ? "..." : "Generate"}</button>}
          <button className="ghost" onClick={fetchTimetable} disabled={loading}>{loading ? "..." : "Refresh"}</button>
        </div>
      </header>

      {editing && (
        <div className="editor">
          <h3>Edit — Day {editing.dayIndex + 1}, Period {editing.periodIndex + 1}</h3>
          <div className="editorRow">
            <input value={editing.subject} onChange={(e) => setEditing({...editing, subject: e.target.value})} />
            <input value={editing.teacher} onChange={(e) => setEditing({...editing, teacher: e.target.value})} />
            <input value={editing.room} onChange={(e) => setEditing({...editing, room: e.target.value})} />
            <button className="primary" onClick={saveEdit}>Save</button>
            <button className="secondary" onClick={() => setEditing(null)}>Cancel</button>
          </div>
        </div>
      )}

      <main>
        {!timetable && !loading && <div className="hint">No timetable yet — have an admin generate it.</div>}
        {timetable && (
          <div className="gridWrap">
            <table className="timetable">
              <thead>
                <tr>
                  <th>Day</th>
                  {timetable[0].periods.map((_, idx) => <th key={idx}>P{idx+1}</th>)}
                </tr>
              </thead>
              <tbody>
                {timetable.map((day, di) => (
                  <tr key={di}>
                    <td className="dayCell">{day.day}</td>
                    {day.periods.map((slot, pi) => {
                      // if role=teacher, server already filtered non-matching slots to Free
                      const bg = colorFor(slot.subject);
                      const isFree = slot.subject === "Free";
                      return (
                        <td
                          key={pi}
                          onClick={() => openEdit(di, pi)}
                          title={role === "admin" ? "Click to edit" : ""}
                          style={{
                            background: isFree ? "#f3f4f6" : bg,
                            color: isFree ? "#374151" : "#fff",
                            cursor: role === "admin" ? "pointer" : "default"
                          }}
                        >
                          <div className="subj">{slot.subject}</div>
                          <div className="teacher">{slot.teacher}</div>
                          <div className="room">{slot.room}</div>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>
      <footer><small>{role === "admin" ? "You are Admin — click a cell to edit." : (role === "teacher" ? `You are Teacher (${teacherName || "You"}) — you can view only your schedule.` : "View only.")}</small></footer>
    </div>
  );
}

export default Timetable;
