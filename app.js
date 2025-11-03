import express from "express";
import { createServer } from "http";
import { Server } from "socket.io";
import cors from "cors";

import uploadQuestion from "./Controller/uploadQuestion.js";
import submit from "./Controller/submit.js";

const app = express();
const port = 3000;

app.use(cors({ origin: "*", methods: ["GET", "POST"], credentials: true }));
app.use(express.json());

app.get("/", (req, res) => res.send("Polling Server Running ✅"));

const server = createServer(app);
const io = new Server(server, { cors: { origin: "*", methods: ["GET", "POST"], credentials: true } });

// In-memory store for questions
const roomQuestions = {};
const roomTeachers = {};

io.on("connection", (socket) => {
  console.log("✅ User connected:", socket.id);

  socket.on("joinRoom", (roomId, userType) => {
    socket.join(roomId);
    console.log(`${socket.id} joined ${roomId} as ${userType}`);

    if (userType === "teacher") roomTeachers[roomId] = socket.id;

    // Send last question if exists
    if (roomQuestions[roomId]) socket.emit("newQuestion", roomQuestions[roomId]);
  });

  socket.on("uploadQuestion", (data) => uploadQuestion(data, socket.id, io, roomQuestions));
  socket.on("submit", (data) => submit(data, socket.id, io, roomQuestions));

  socket.on("disconnect", () => {
    console.log(`❌ User disconnected: ${socket.id}`);
    for (const roomId in roomTeachers) {
      if (roomTeachers[roomId] === socket.id) {
        io.to(roomId).emit("teacherLeft");
        delete roomTeachers[roomId];
      }
    }
  });
});

server.listen(port, () => console.log(`🚀 Server running at http://localhost:${port}`));
