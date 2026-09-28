import { io } from "socket.io-client";

const socket = io( process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000", { autoConnect: true, reconnection: true, reconnectionAttempts: Infinity, reconnectionDelay: 1000, reconnectionDelayMax: 1000, timeout: 10000, } );

socket.on("connect", () => {
  console.log("Socket connected:", socket.id);
});

socket.on("disconnect", () => {
  console.log("Socket disconnected");
});

export default socket;