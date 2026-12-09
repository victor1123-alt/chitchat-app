
const express = require("express");
const http = require("http");
const WebSocket = require("ws");
const path = require("path");
require("dotenv").config();

const sequelize = require("../config/database");
const User = require("./models/User");
const Message = require("./models/Message");

// Initialize Express application
const app = express();

// Create HTTP server
const server = http.createServer(app);

// Initialize WebSocket server
const wss = new WebSocket.Server({ server });

// Middleware
app.use(express.json());

// Serve frontend files
app.use(express.static(path.join(__dirname, "../client")));

// ======================================
// EXPRESS ROUTES
// ======================================

// Server status
app.get("/api", (req, res) => {
    res.json({
        message: "ChitChat server is running"
    });
});

// Register a user
app.post("/api/users", async (req, res) => {
    try {
        const username = String(req.body.username || "").trim();

        if (!username || username.length > 50) {
            return res.status(400).json({
                message: "Enter a valid username"
            });
        }

        const [user, created] = await User.findOrCreate({
            where: { username }
        });

        if (!created) {
            return res.status(409).json({
                message: "Username already exists"
            });
        }

        return res.status(201).json({
            message: "User registered successfully",
            user
        });

    } catch (error) {
        console.error("User registration error:", error.message);

        return res.status(500).json({
            message: "Unable to register user"
        });
    }
});

// Retrieve previous messages
app.get("/api/messages", async (req, res) => {
    try {
        const messages = await Message.findAll({
            order: [["createdAt", "ASC"]],
            limit: 100
        });

        return res.json(messages);

    } catch (error) {
        console.error("Message retrieval error:", error.message);

        return res.status(500).json({
            message: "Unable to retrieve messages"
        });
    }
});

// ======================================
// ONLINE USERS MANAGEMENT
// ======================================


function broadcastOnlineUsers() {
    wss.clients.forEach((client) => {
        if (
            client.readyState === WebSocket.OPEN &&
            client.username
        ) {
            // Get all connected users except the current user
            const users = new Set();

            wss.clients.forEach((otherClient) => {
                if (
                    otherClient.readyState === WebSocket.OPEN &&
                    otherClient.username &&
                    otherClient.username !== client.username
                ) {
                    users.add(otherClient.username);
                }
            });

            client.send(JSON.stringify({
                type: "users",
                users: Array.from(users)
            }));
        }
    });
}


// ======================================
// WEBSOCKET COMMUNICATION
// ======================================

wss.on("connection", (ws) => {
    console.log("A user connected");

    ws.username = null;

    // Receive messages from connected users
    ws.on("message", async (data) => {
        try {
            const payload = JSON.parse(data.toString());

            // USER JOINS THE CHAT
            if (payload.type === "join") {
                const username = String(
                    payload.username || ""
                ).trim();

                if (!username || username.length > 50) {
                    ws.close(1008, "Invalid username");
                    return;
                }

                const [user] = await User.findOrCreate({
                    where: { username }
                });

                ws.username = user.username;

                console.log(`${ws.username} joined ChitChat`);

                // Update online users for everyone
                broadcastOnlineUsers();

                return;
            }

            // RECEIVE AND BROADCAST CHAT MESSAGES
            if (payload.type === "message") {
                if (!ws.username) {
                    return;
                }

                const messageText = String(
                    payload.message || ""
                ).trim();

                if (
                    !messageText ||
                    messageText.length > 5000
                ) {
                    return;
                }

                // Save message to MySQL
                const savedMessage = await Message.create({
                    username: ws.username,
                    message: messageText
                });

                // Prepare message data
                const messageData = JSON.stringify({
                    type: "message",
                    username: savedMessage.username,
                    message: savedMessage.message,
                    time: savedMessage.createdAt
                });

                // Broadcast to all connected users
                wss.clients.forEach((client) => {
                    if (client.readyState === WebSocket.OPEN) {
                        client.send(messageData);
                    }
                });

                console.log(
                    `${ws.username}: ${messageText}`
                );
            }

        } catch (error) {
            console.error(
                "WebSocket message error:",
                error.message
            );
        }
    });

    // USER DISCONNECTS
    ws.on("close", () => {
        console.log(
            `${ws.username || "A user"} disconnected`
        );

        // Refresh online users list
        broadcastOnlineUsers();
    });

    // HANDLE CONNECTION ERRORS
    ws.on("error", (error) => {
        console.error("WebSocket error:", error.message);
    });
});

// ======================================
// START SERVER
// ======================================

async function startServer() {
    try {
        // Test MySQL connection
        await sequelize.authenticate();

        console.log("MySQL database connected successfully");

        // Create database tables
        await sequelize.sync();

        console.log("Database models synchronized");

        // Start HTTP and WebSocket server
        const PORT = process.env.PORT || 3000;

        server.listen(PORT, () => {
            console.log("----------------------------------");
            console.log("       CHITCHAT SERVER");
            console.log("----------------------------------");
            console.log(`Server running on port ${PORT}`);
            console.log(`Frontend: http://localhost:${PORT}`);
            console.log("WebSocket server is ready");
            console.log("----------------------------------");
        });

    } catch (error) {
        console.error(
            "Unable to start ChitChat:",
            error.message
        );

        process.exit(1);
    }
}

startServer();
