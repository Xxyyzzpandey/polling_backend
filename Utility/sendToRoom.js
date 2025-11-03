const DEBUG = true; // Set to false to disable console logs

export default function sendToRoom(event, data, io, roomName) {
  io.to(roomName).emit(event, data);
  if (DEBUG) {
    console.log(`Event '${event}' sent to room '${roomName}' with data:`, data);
  }
}
