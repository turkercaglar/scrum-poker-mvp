export const SOCKET_IO_COMPAT_SCRIPT = `
(function () {
  function createSocket() {
    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const wsUrl = protocol + "//" + window.location.host + "/ws";

    const handlers = new Map();
    const pendingMessages = [];

    const socket = {
      id:
        window.crypto && window.crypto.randomUUID
          ? window.crypto.randomUUID()
          : String(Date.now()) + "-" + Math.random().toString(16).slice(2),
      connected: false,

      on(eventName, callback) {
        if (!handlers.has(eventName)) {
          handlers.set(eventName, []);
        }

        handlers.get(eventName).push(callback);
        return socket;
      },

      emit(eventName, payload) {
        const message = {
          event: eventName,
          payload
        };

        if (socket.connected && socket._ws.readyState === WebSocket.OPEN) {
          socket._ws.send(JSON.stringify(message));
          return;
        }

        pendingMessages.push(message);
      }
    };

    function trigger(eventName, payload) {
      const eventHandlers = handlers.get(eventName) || [];

      eventHandlers.forEach((callback) => {
        callback(payload);
      });
    }

    const ws = new WebSocket(wsUrl);
    socket._ws = ws;

    ws.addEventListener("open", () => {
      socket.connected = true;

      trigger("connect");

      while (pendingMessages.length > 0) {
        ws.send(JSON.stringify(pendingMessages.shift()));
      }
    });

    ws.addEventListener("message", (messageEvent) => {
      try {
        const message = JSON.parse(messageEvent.data);

        if (!message.event) {
          return;
        }

        trigger(message.event, message.payload);
      } catch {
        // Geçersiz mesaj gelirse uygulamayı bozma.
      }
    });

    ws.addEventListener("close", () => {
      socket.connected = false;
      trigger("disconnect");
    });

    ws.addEventListener("error", () => {
      trigger("connect_error");
    });

    return socket;
  }

  window.io = createSocket;
})();
`;

export function send(socket, event, payload) {
  if (!socket || socket.readyState !== WebSocket.OPEN) {
    return;
  }

  socket.send(
    JSON.stringify({
      event,
      payload
    })
  );
}
