// FILE: client/src/App.js
import React, { useState, useEffect } from "react";
import io from "socket.io-client";
import CodeEditor from "./CodeEditor";
import "./App.css";

const socket = io.connect("http://localhost:3001");

function App() {
  const [joined, setJoined] = useState(false);
  const [roomId, setRoomId] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [isCreating, setIsCreating] = useState(true);
  const [isHost, setIsHost] = useState(false);

  useEffect(() => {
    socket.on("join-success", ({ roomId, isHost }) => {
      setJoined(true);
      setIsHost(isHost);
    });

    socket.on("error", (message) => {
      alert(message);
    });

    return () => {
      socket.off("join-success");
      socket.off("error");
    };
  }, []);

  const handleAction = () => {
    if (!roomId || !username || !password) {
      alert("Please fill in all fields (including password)!");
      return;
    }

    if (isCreating) {
      socket.emit("create-room", { roomId, username, password });
    } else {
      socket.emit("join-room", { roomId, username, password });
    }
  };

  // NEW: Reset state to go back to Join Screen
  const handleLeave = () => {
    setJoined(false);
    setRoomId("");
    setUsername("");
    setPassword("");
    setIsHost(false);
  };

  if (!joined) {
    return (
      <div className="join-container">
        <div className="join-form">
          <h1>Collaborative Editor</h1>
          <div className="form-toggle">
            <button 
              className={isCreating ? "active" : ""} 
              onClick={() => setIsCreating(true)}
            >
              Create Meeting
            </button>
            <button 
              className={!isCreating ? "active" : ""} 
              onClick={() => setIsCreating(false)}
            >
              Join Meeting
            </button>
          </div>

          <input 
            placeholder="Room ID" 
            value={roomId}
            onChange={(e) => setRoomId(e.target.value)} 
          />
          <input 
            placeholder="Username" 
            value={username}
            onChange={(e) => setUsername(e.target.value)} 
          />
          <input 
            type="password"
            placeholder={isCreating ? "Set Room Password" : "Enter Room Password"} 
            value={password}
            onChange={(e) => setPassword(e.target.value)} 
          />
          
          <button className="submit-btn" onClick={handleAction}>
            {isCreating ? "Create & Join" : "Join Room"}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="App">
      <CodeEditor 
        socket={socket} 
        roomId={roomId} 
        username={username} 
        isHost={isHost}
        onLeave={handleLeave} /* Pass the function down */
      />
    </div>
  );
}

export default App;