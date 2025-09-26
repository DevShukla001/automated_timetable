// src/App.jsx
import React, { useState } from "react";
import Timetable from "./Timetable";
import "./index.css";

const API = "http://localhost:5000";

function App() {
  const [token, setToken] = useState(null);
  const [role, setRole] = useState(null);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [teacherName, setTeacherName] = useState(null);

  const handleLogin = async (e) => {
    e.preventDefault();
    try {
      const res = await fetch(`${API}/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json();
      if (res.ok && data.token) {
        setToken(data.token);
        setRole(data.role);
        setTeacherName(data.teacherName || null);
      } else {
        alert(data.message || "Login failed");
      }
    } catch (err) {
      console.error(err);
      alert("Login error");
    }
  };

  if (!token) {
    return (
      <div className="loginWrap">
        <div className="card">
          <h2>🔐 Login</h2>
          <form onSubmit={handleLogin}>
            <input placeholder="username" value={username} onChange={(e) => setUsername(e.target.value)} />
            <input placeholder="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
            <button type="submit" className="primary">Login</button>
          </form>
          <div style={{ marginTop: 10 }}>
            <small>Use <b>admin/admin123</b> or <b>alice/alice123</b> / <b>bob/bob123</b> / <b>carol/carol123</b></small>
          </div>
        </div>
      </div>
    );
  }

  return <Timetable token={token} role={role} teacherName={teacherName} />;
}

export default App;
