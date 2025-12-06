const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');

const app = express();
app.use(cors());

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: "http://localhost:3000",
    methods: ["GET", "POST"],
  },
});

const rooms = {};

io.on("connection", (socket) => {
  socket.on("create-room", ({ roomId, username, password }) => {
    if (rooms[roomId]) {
      socket.emit("error", "Room already exists! Please join instead.");
      return;
    }
    rooms[roomId] = {
      code: "// Start coding here...",
      language: "python",
      password: password,
      hostId: socket.id,
      users: []
    };
    joinRoomLogic(socket, roomId, username);
  });
  socket.on("join-room", ({ roomId, username, password }) => {
    if (!rooms[roomId]) {
      socket.emit("error", "Room does not exist!");
      return;
    }
    if (rooms[roomId].password !== password) {
      socket.emit("error", "Incorrect Password!");
      return;
    }
    joinRoomLogic(socket, roomId, username);
  });
  socket.on("sync-users", ({ roomId }) => {
    if (rooms[roomId]) {
      socket.emit("user-list-update", rooms[roomId].users);
    }
  });
  function joinRoomLogic(socket, roomId, username) {
    socket.join(roomId);
    rooms[roomId].users.push({ id: socket.id, username });
    const isHost = rooms[roomId].hostId === socket.id;
    socket.emit("join-success", { roomId, isHost });
    socket.emit("code-update", rooms[roomId].code);
    socket.emit("language-update", rooms[roomId].language);
    io.to(roomId).emit("user-list-update", rooms[roomId].users);
  }
  socket.on("code-change", ({ roomId, code }) => {
    if (rooms[roomId]) {
      rooms[roomId].code = code;
      socket.to(roomId).emit("code-update", code);
    }
  });

  socket.on("language-change", ({ roomId, language }) => {
    if (rooms[roomId]) {
      rooms[roomId].language = language;
      io.to(roomId).emit("language-update", language);
    }
  });

  socket.on("typing", ({ roomId, username }) => {
    socket.to(roomId).emit("user-typing", username);
  });

  socket.on("disconnect", () => {
    for (const roomId in rooms) {
      const index = rooms[roomId].users.findIndex(u => u.id === socket.id);
      if (index !== -1) {
        rooms[roomId].users.splice(index, 1);
        io.to(roomId).emit("user-list-update", rooms[roomId].users);
      }
    }
  });
});

server.listen(3001, () => {
  console.log("SERVER RUNNING ON PORT 3001");
});