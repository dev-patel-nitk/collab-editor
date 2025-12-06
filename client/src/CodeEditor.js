
import React, { useState, useEffect, useCallback, useRef } from "react";
import Editor from "@monaco-editor/react";
import debounce from "lodash/debounce";

const BOILERPLATES = {
  python: `def main():\n    print("Hello World")\n\nif __name__ == "__main__":\n    main()`,
  java: `public class Main {\n    public static void main(String[] args) {\n        System.out.println("Hello World");\n    }\n}`,
  cpp: `#include <iostream>\n\nint main() {\n    std::cout << "Hello World";\n    return 0;\n}`,
  c: `#include <stdio.h>\n\nint main() {\n    printf("Hello World");\n    return 0;\n}`
};

const CodeEditor = ({ socket, roomId, username, isHost }) => {
  const [code, setCode] = useState("// Loading...");
  const [language, setLanguage] = useState("python");
  const [theme, setTheme] = useState("vs-dark");
  const [fontSize, setFontSize] = useState(16);
  const [users, setUsers] = useState([]);
  const [typingUser, setTypingUser] = useState("");
  const [copySuccess, setCopySuccess] = useState("");

  const typingTimeoutRef = useRef(null);

  useEffect(() => {
    // Listeners
    socket.on("code-update", (newCode) => setCode(newCode));
    socket.on("language-update", (newLang) => setLanguage(newLang));
    socket.on("user-list-update", (userList) => setUsers(userList));
    socket.on("user-typing", (user) => {
      setTypingUser(`${user} is typing...`);
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = setTimeout(() => setTypingUser(""), 2000);
    });

    // THE FIX: Ask server for the user list immediately upon mounting
    socket.emit("sync-users", { roomId });

    return () => {
      socket.off("code-update");
      socket.off("language-update");
      socket.off("user-list-update");
      socket.off("user-typing");
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    };
  }, [socket, roomId]);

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

  return (
    <div className={`editor-wrapper ${theme}`}>
      <div className="sidebar">
        <div className="sidebar-header">
          <h3>Room: {roomId}</h3>
          <div className="status-badges">
            <div className="user-count-badge">
               🟢 {users.length} User{users.length !== 1 ? 's' : ''} Online
            </div>
            {isHost && <div className="host-badge">👑 Host</div>}
          </div>
        </div>
        
        <div className="users-list">
          <ul>
            {users.map((u) => (
              <li key={u.id}>
                <span className="user-avatar">{u.username.charAt(0).toUpperCase()}</span>
                {u.username} {u.username === username && " (You)"}
              </li>
            ))}
          </ul>
        </div>

        <div className="sidebar-footer">
          <button className="copy-btn" onClick={copyToClipboard}>
            {copySuccess || "Copy Code"}
          </button>
          <button className="reset-btn" onClick={handleReset}>
            Reset Code
          </button>
        </div>
      </div>

      <div className="main-editor">
        <div className="toolbar">
          <div className="toolbar-group">
            <select value={language} onChange={handleLanguageChange}>
              <option value="python">Python</option>
              <option value="java">Java</option>
              <option value="cpp">C++</option>
              <option value="c">C</option>
            </select>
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

        <Editor
          height="100%"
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
      </div>
    </div>
  );
};

export default CodeEditor;