import { SOCKET_IO_COMPAT_SCRIPT } from "./socket-compat.js";
import { RoomDurableObject } from "./room-durable-object.js";
import { handleEstimateTopic } from "./ai-estimation.js";

export { RoomDurableObject };

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/api/estimate-topic") {
      return handleEstimateTopic(request, env);
    }

    if (url.pathname === "/health") {
      return new Response("Space Scrum Worker is running.");
    }

    if (url.pathname === "/socket.io/socket.io.js") {
      return new Response(SOCKET_IO_COMPAT_SCRIPT, {
        headers: {
          "Content-Type": "application/javascript; charset=utf-8"
        }
      });
    }

    if (url.pathname === "/ws") {
      const roomObjectId = env.ROOMS.idFromName("global");
      const roomObject = env.ROOMS.get(roomObjectId);

      return roomObject.fetch(request);
    }

    return env.ASSETS.fetch(request);
  }
};
