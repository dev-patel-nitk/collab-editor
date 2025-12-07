// FILE: client/src/CodeEditor.js
import React, { useState, useEffect, useCallback, useRef } from "react";
import Editor from "@monaco-editor/react";
import debounce from "lodash/debounce";
import Chat from "./Chat"; // Ensure Chat.js exists in the same folder

const BOILERPLATES = {
  python: `def main():\n    print("Hello World")\n\nif __name__ == "__main__":\n    main()`,
  java: `public class Main {\n    public static void main(String[] args) {\n        System.out.println("Hello World");\n    }\n}`,
  cpp: `#include <iostream>\n\nint main() {\n    std::cout << "Hello World";\n    return 0;\n}`,
  c: `#include <stdio.h>\n\nint main() {\n    printf("Hello World");\n    return 0;\n}`
};

const CodeEditor = ({ socket, roomId, username, isHost, onLeave }) => {
  // --- STATE ---
  const [code, setCode] = useState("// Loading...");
  const [language, setLanguage] = useState("python");
  const [theme, setTheme] = useState("vs-dark");
  const [fontSize, setFontSize] = useState(16);
  const [users, setUsers] = useState([]);
  const [typingUser, setTypingUser] = useState("");
  const [copySuccess, setCopySuccess] = useState("");
  
  // Terminal State
  const [output, setOutput] = useState("");
  const [isRunning, setIsRunning] = useState(false);

  const typingTimeoutRef = useRef(null);

  // --- SOCKET LISTENERS ---
  useEffect(() => {
    // 1. Sync Code
    socket.on("code-update", (newCode) => setCode(newCode));
    
    // 2. Sync Language
    socket.on("language-update", (newLang) => setLanguage(newLang));
    
    // 3. Sync User List
    socket.on("user-list-update", (userList) => setUsers(userList));
    
    // 4. Typing Indicator
    socket.on("user-typing", (user) => {
      setTypingUser(`${user} is typing...`);
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = setTimeout(() => setTypingUser(""), 2000);
    });

    // 5. Code Execution Output
    socket.on("code-output", (result) => {
      setOutput(result);
      setIsRunning(false);
    });

    // 6. Room Ended by Host
    socket.on("room-ended", () => {
      alert("The host has ended the meeting.");
      onLeave(); // Return to join screen
    });

    // Force sync user list on mount
    socket.emit("sync-users", { roomId });

    // Cleanup
    return () => {
      socket.off("code-update");
      socket.off("language-update");
      socket.off("user-list-update");
      socket.off("user-typing");
      socket.off("code-output");
      socket.off("room-ended");
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    };
  }, [socket, roomId, onLeave]);

  // --- HANDLERS ---

  // Debounce code changes to avoid spamming sockets
  const debouncedEmit = useCallback(
    debounce((newCode) => {
      socket.emit("code-change", { roomId, code: newCode });
    }, 300), 
    [roomId, socket]
  );

  const handleEditorChange = (value) => {
    setCode(value);
    debouncedEmit(value);
    socket.emit("typing", { roomId, username });
  };

  const handleLanguageChange = (e) => {
    const newLang = e.target.value;
    setLanguage(newLang);
    socket.emit("language-change", { roomId, language: newLang });
  };

  const handleThemeToggle = () => {
    setTheme(prev => prev === "vs-dark" ? "light" : "vs-dark");
  };

  const handleFontSizeChange = (e) => {
    setFontSize(parseInt(e.target.value));
  };

  const handleReset = () => {
    const boilerplate = BOILERPLATES[language] || "";
    setCode(boilerplate);
    socket.emit("code-change", { roomId, code: boilerplate });
  };

  const copyToClipboard = () => {
    navigator.clipboard.writeText(code).then(() => {
      setCopySuccess("Copied!");
      setTimeout(() => setCopySuccess(""), 2000);
    });
  };

  const runCode = () => {
    setIsRunning(true);
    setOutput("Running...");
    socket.emit("run-code", { roomId, language, code });
  };

  const leaveRoom = () => {
    socket.emit("leave-room", { roomId });
    onLeave();
  };

  const endRoom = () => {
    if (window.confirm("Are you sure you want to end the meeting for everyone?")) {
      socket.emit("end-room", { roomId });
      onLeave();
    }
  };

  // --- RENDER ---
  return (
    <div className={`editor-wrapper ${theme}`}>
      {/* SIDEBAR */}
      <div className="sidebar">
        <div className="sidebar-header">
          <h3>Room: {roomId}</h3>
          <div className="status-badges">
            <div className="user-count-badge">
               🟢 {users.length} Online
            </div>
            {isHost && <div className="host-badge">👑 Host</div>}
          </div>
        </div>
        
        {/* User List */}
        <div className="users-list-compact">
          <h4>Users</h4>
          <ul>
            {users.map((u) => (
              <li key={u.id}>{u.username} {u.username === username && "(You)"}</li>
            ))}
          </ul>
        </div>

        {/* Chat Component */}
        <Chat socket={socket} roomId={roomId} username={username} />

        {/* Sidebar Footer */}
        <div className="sidebar-footer">
          <div className="footer-buttons" style={{ display: 'flex', gap: '10px' }}>
            <button className="copy-btn" onClick={copyToClipboard} style={{ flex: 1 }}>
              {copySuccess || "Copy"}
            </button>
            <button className="reset-btn" onClick={handleReset} style={{ flex: 1 }}>
              Reset
            </button>
          </div>

          <div className="exit-buttons">
            {isHost ? (
              <button className="end-btn" onClick={endRoom} style={{ backgroundColor: '#da3633' }}>
                End Meeting
              </button>
            ) : (
              <button className="leave-btn" onClick={leaveRoom} style={{ backgroundColor: '#d29922' }}>
                Leave Room
              </button>
            )}
          </div>
        </div>
      </div>

      {/* MAIN EDITOR AREA */}
      <div className="main-editor">
        {/* Toolbar */}
        <div className="toolbar">
          <div className="toolbar-group">
            <select value={language} onChange={handleLanguageChange}>
              <option value="python">Python</option>
              <option value="java">Java</option>
              <option value="cpp">C++</option>
              <option value="c">C</option>
            </select>
            
            <button className="run-btn" onClick={runCode} disabled={isRunning}>
              {isRunning ? "Running..." : "▶ Run Code"}
            </button>
          </div>

          <div className="toolbar-group">
            <label style={{ fontSize: '12px' }}>Size: {fontSize}px</label>
            <input 
              type="range" 
              min="12" 
              max="24" 
              value={fontSize} 
              onChange={handleFontSizeChange} 
            />
          </div>

          <div className="toolbar-group">
            <button className="theme-toggle" onClick={handleThemeToggle}>
              {theme === "vs-dark" ? "☀️ Light" : "🌙 Dark"}
            </button>
          </div>
          
          <span className="typing-indicator">{typingUser}</span>
        </div>

        {/* Editor + Terminal Split */}
        <div className="editor-area">
          <Editor
            height="70%"
            theme={theme}
            language={language}
            value={code}
            onChange={handleEditorChange}
            options={{
              minimap: { enabled: false },
              fontSize: fontSize,
              wordWrap: "on",
              scrollBeyondLastLine: false,
              automaticLayout: true,
            }}
          />
          
          {/* Terminal Output */}
          <div className="terminal-panel">
            <div className="terminal-header">Output Console</div>
            <pre className="terminal-content">
              {output || "Click 'Run Code' to see output here..."}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CodeEditor;