import sendToRoom from "../Utility/sendToRoom.js";

export default function submit({ choosedAns, roomId }, socketId, io, roomQuestions) {
  try {
    const question = roomQuestions[roomId];
    if (!question) return io.to(socketId).emit("failed", { msg: "No active question" });

    if (choosedAns < 0 || !question.options.find((o) => o.id === choosedAns))
      return io.to(socketId).emit("failed", { msg: "Invalid Option" });

    // Update votes
    const opt = question.options.find((o) => o.id === choosedAns);
    opt.optionVotes++;
    question.totalVotes++;

    // Live poll stats
    const correctOpt = question.options.find((o) => o.id === question.correctId);
    const totalParticipants = question.totalVotes;
    const passed = correctOpt?.optionVotes || 0;
    const failed = totalParticipants - passed;

    const resultSummary = {
      questionId: question.questionId,
      questionText: question.questionText,
      totalParticipants,
      passed,
      failed,
      correctOption: correctOpt,
      options: question.options,
    };

    sendToRoom("pollResults", resultSummary, io, roomId);
  } catch (err) {
    console.error("Error in submit:", err);
    io.to(socketId).emit("failed", { msg: "Error submitting answer" });
  }
}
