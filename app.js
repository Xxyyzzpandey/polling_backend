import express from "express";
import { createServer } from "http";
import { Server } from "socket.io";
import cors from "cors";

const app = express();
const port = 3000;

app.use(cors({ origin: "*", methods: ["GET", "POST"], credentials: true }));
app.use(express.json());

app.get("/", (req, res) => res.send("Polling Server Running ✅"));

const server = createServer(app);
const io = new Server(server, { cors: { origin: "*", methods: ["GET", "POST"], credentials: true } });

// In-memory stores
const roomQuestions = {};  // roomId -> question object
const roomTimers = {};     // roomId -> interval
const roomTeachers = {};   // roomId -> teacher socket

io.on("connection", (socket) => {
  console.log("✅ User connected:", socket.id);

  socket.on("joinRoom", (roomId, userType) => {
    socket.join(roomId);
    console.log(`${socket.id} joined ${roomId} as ${userType}`);

    if (userType === "teacher") roomTeachers[roomId] = socket.id;

    // Send current question to student/teacher
    if (roomQuestions[roomId]) {
      socket.emit("newQuestion", roomQuestions[roomId]);
    }
  });

  // Teacher uploads question
  socket.on("uploadQuestion", ({ roomId, formData }) => {
    formData.remainingTime = formData.timer;
    formData.status = "active";
    formData.totalVotes = 0;
    formData.options = formData.options.map((o) => ({ ...o, optionVotes: 0 }));

    roomQuestions[roomId] = formData;

    // Clear previous timer
    if (roomTimers[roomId]) clearInterval(roomTimers[roomId]);

    // Start countdown
    roomTimers[roomId] = setInterval(() => {
      const q = roomQuestions[roomId];
      if (!q) return;

      if (q.remainingTime > 0) {
        q.remainingTime -= 1;
        io.to(roomId).emit("timerUpdate", { remainingTime: q.remainingTime });
      } else {
        q.status = "ended";
        io.to(roomId).emit("pollEnded");
        clearInterval(roomTimers[roomId]);
        delete roomTimers[roomId];
      }
    }, 1000);

    io.to(roomId).emit("newQuestion", formData);
  });

  // Student submits vote
  // When a student submits an answer
socket.on("submit", ({ choosedAns, roomId }) => {
  const question = roomQuestions[roomId];
  if (!question || question.status === "ended") return;

  // Increment vote for selected option
  const option = question.options.find((o) => o.id === choosedAns);
  if (option) option.optionVotes += 1;

  // Increment total votes
  question.totalVotes = question.options.reduce((sum, o) => sum + o.optionVotes, 0);

  // Broadcast updated question to all clients
  io.to(roomId).emit("updateQuestion", question);
});


  // Teacher disconnected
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
