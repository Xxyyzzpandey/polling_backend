import sendToRoom from "../Utility/sendToRoom.js";

export default function uploadQuestion(data, socketId, io, roomQuestions) {
  try {
    const { formData, roomId } = data;

    if (!formData || !roomId)
      return io.to(socketId).emit("failed", { msg: "Invalid question or room" });

    if (!formData.questionText?.trim())
      return io.to(socketId).emit("failed", { msg: "Question text is required" });

    if (!Array.isArray(formData.options) || formData.options.length < 2)
      return io.to(socketId).emit("failed", { msg: "At least 2 options are required" });

    if (formData.options.some((o) => !o.optionText?.trim()))
      return io.to(socketId).emit("failed", { msg: "All options must be filled" });

    if (formData.correctId === -1)
      return io.to(socketId).emit("failed", { msg: "Select correct answer" });

    // Generate unique question ID
    const questionId = Date.now();

    // Save question
    roomQuestions[roomId] = {
      questionId,
      ...formData,
      totalVotes: 0,
      remainingTime: formData.timer || 10,
      options: formData.options.map((opt) => ({ ...opt, optionVotes: 0 })),
    };

    // Send new question to room
    sendToRoom("newQuestion", roomQuestions[roomId], io, roomId);

    // Start shared countdown
    const interval = setInterval(() => {
      const q = roomQuestions[roomId];
      if (!q) return clearInterval(interval);

      q.remainingTime -= 1;

      io.to(roomId).emit("timerUpdate", { questionId: q.questionId, remainingTime: q.remainingTime });

      if (q.remainingTime <= 0) {
        clearInterval(interval);

        const totalParticipants = q.totalVotes;
        const correctOpt = q.options.find((o) => o.id === q.correctId);
        const passed = correctOpt?.optionVotes || 0;
        const failed = totalParticipants - passed;

        const finalResult = {
          questionId: q.questionId,
          questionText: q.questionText,
          totalVotes: totalParticipants,
          passed,
          failed,
          correctOption: correctOpt,
          options: q.options,
        };

        io.to(roomId).emit("pollEnded", finalResult);
      }
    }, 1000);
  } catch (err) {
    console.error("Error in uploadQuestion:", err);
    io.to(socketId).emit("failed", { msg: "Error uploading question" });
  }
}
