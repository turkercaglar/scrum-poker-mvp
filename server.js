const path = require("path");
const http = require("http");
const express = require("express");
const { Server } = require("socket.io");

const { getPublicRoomState } = require("./src/room-state");
const { registerSocketHandlers } = require("./src/socket-handlers");

/*
  Express uygulaması HTTP isteklerini yönetir.
  Socket.IO ise gerçek zamanlı çift yönlü iletişim için kullanılır.
*/
const app = express();
const server = http.createServer(app);
const io = new Server(server);

const PORT = process.env.PORT || 3000;

/*
  MVP aşamasında odalar veritabanında değil, server belleğinde tutulur.

  Map yapısı:
  key   => roomCode
  value => room object
*/
const rooms = new Map();

/*
  public klasöründeki frontend dosyalarını servis ediyoruz.
  Örneğin:
  - public/index.html
  - public/style.css
  - public/app.js
*/
app.use(express.static(path.join(__dirname, "public")));


/*
  Belirli bir odadaki tüm kullanıcılara güncel oda state'ini gönderir.
  io.to(roomCode) sadece ilgili socket odasındaki kullanıcılara yayın yapar.
*/
function emitRoomState(roomCode) {
  const room = rooms.get(roomCode);

  if (!room) {
    return;
  }

  io.to(roomCode).emit("room_state", getPublicRoomState(room));
}

registerSocketHandlers(io, rooms, emitRoomState);

server.listen(PORT, () => {
  console.log(`Server çalışıyor: http://localhost:${PORT}`);
});