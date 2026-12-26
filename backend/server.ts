// backend/server.ts

import { createServer } from "node:http";
import { Server } from "socket.io";
import { Game } from "./game.ts"

const httpServer = createServer();

const io = new Server(httpServer, {
    cors: {
        origin: "https://localhost:5173"
    }
});

const game= new Game();

io.on("connection", (socket) => {
    console.log("Player connected:", socket.id);

    socket.on("disconnect", () => {
        console.log("Player disconnected:", socket.id);
    });
});

setInterval(() => {
    const gameState = {
        players: game.players,
        boxes: game.boxes
    };

    io.emit("gameState", gameState);
}, 50);

const PORT = 3000;
httpServer.listen(PORT, () => {
    console.log("Server listening on port ${PORT}");
});