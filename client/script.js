
// ======================================
// CHITCHAT FRONTEND JAVASCRIPT
// ======================================

// WebSocket connection URL
const WS_URL =
    `${window.location.protocol === "https:" ? "wss" : "ws"}://${window.location.host}`;

// ======================================
// HTML ELEMENTS
// ======================================

const messagesContainer =
    document.getElementById("messagesContainer");

const messagesList =
    document.getElementById("messagesList");

const messageForm =
    document.getElementById("messageForm");

const messageInput =
    document.getElementById("messageInput");

const sendButton =
    document.getElementById("sendButton");

const usernameModal =
    document.getElementById("usernameModal");

const usernameForm =
    document.getElementById("usernameForm");

const usernameInput =
    document.getElementById("usernameInput");

const usernameError =
    document.getElementById("usernameError");

const profileName =
    document.getElementById("profileName");

const userAvatar =
    document.getElementById("userAvatar");

const changeNameBtn =
    document.getElementById("changeNameBtn");

const onlineUsers =
    document.getElementById("onlineUsers");

const onlineCount =
    document.getElementById("onlineCount");

const connectionDot =
    document.getElementById("connectionDot");

const connectionText =
    document.getElementById("connectionText");

// ======================================
// APPLICATION VARIABLES
// ======================================

let username = "";
let socket = null;
let connecting = false;

// ======================================
// USER PROFILE
// ======================================

// Update the displayed username
function setProfile(name) {
    username = name;

    profileName.textContent = name;
    userAvatar.textContent = name.charAt(0).toUpperCase();

    localStorage.setItem("chitchat_username", name);
}

// Open username modal
function openUsernameModal() {
    usernameModal.classList.remove("hidden");

    usernameInput.value = username;
    usernameError.textContent = "";

    usernameInput.focus();
}

// Close username modal
function closeUsernameModal() {
    usernameModal.classList.add("hidden");
}

// ======================================
// CONNECTION STATUS
// ======================================

function updateConnectionStatus(status, connected) {
    connectionText.textContent = status;

    connectionDot.classList.toggle(
        "disconnected",
        !connected
    );

    sendButton.disabled = !connected;
}

// ======================================
// MESSAGE DISPLAY
// ======================================

function displayMessage(data) {
    const welcomeMessage =
        messagesList.querySelector(".welcome-message");

    if (welcomeMessage) {
        welcomeMessage.remove();
    }

    const messageElement = document.createElement("div");

    messageElement.className = "message";

    // Identify messages sent by the current user
    if (data.username === username) {
        messageElement.classList.add("own");
    }

    // Message information
    const messageMeta = document.createElement("div");
    messageMeta.className = "message-meta";

    const sender = document.createElement("strong");
    sender.textContent = data.username;

    const timestamp = document.createElement("span");

    const messageDate = data.time
        ? new Date(data.time)
        : new Date();

    timestamp.textContent =
        Number.isNaN(messageDate.getTime())
            ? ""
            : messageDate.toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit"
            });

    messageMeta.appendChild(sender);
    messageMeta.appendChild(timestamp);

    // Message content
    const messageBubble = document.createElement("div");

    messageBubble.className = "message-bubble";
    messageBubble.textContent = data.message;

    messageElement.appendChild(messageMeta);
    messageElement.appendChild(messageBubble);

    messagesList.appendChild(messageElement);

    // Scroll to latest message
    messagesContainer.scrollTop =
        messagesContainer.scrollHeight;
}

// ======================================
// SYSTEM MESSAGES
// ======================================

function displaySystemMessage(message) {
    const systemElement = document.createElement("div");

    systemElement.className = "system-message";
    systemElement.textContent = message;

    messagesList.appendChild(systemElement);

    messagesContainer.scrollTop =
        messagesContainer.scrollHeight;
}

// ======================================
// ONLINE USERS SIDEBAR
// ======================================

function displayOnlineUsers(users) {
    onlineUsers.replaceChildren();

    onlineCount.textContent = users.length;

    if (users.length === 0) {
        const emptyMessage = document.createElement("p");

        emptyMessage.className = "empty-online";
        emptyMessage.textContent = "No users online";

        onlineUsers.appendChild(emptyMessage);

        return;
    }

    users.forEach((name) => {
        const userElement = document.createElement("div");

        userElement.className = "online-user";

        // User avatar
        const avatar = document.createElement("div");

        avatar.className = "online-avatar";

        avatar.textContent =
            name.charAt(0).toUpperCase();

        // Online indicator
        const indicator = document.createElement("span");

        indicator.className = "user-online-dot";

        avatar.appendChild(indicator);

        // Username
        const nameElement = document.createElement("span");

        nameElement.className = "online-user-name";
        nameElement.textContent = name;

        userElement.appendChild(avatar);
        userElement.appendChild(nameElement);

        onlineUsers.appendChild(userElement);
    });
}

// ======================================
// LOAD PREVIOUS MESSAGES FROM MYSQL
// ======================================

async function loadPreviousMessages() {
    try {
        const response = await fetch("/api/messages");

        if (!response.ok) {
            throw new Error("Unable to retrieve messages");
        }

        const messages = await response.json();

        messages.forEach((message) => {
            displayMessage({
                username: message.username,
                message: message.message,
                time: message.createdAt
            });
        });

    } catch (error) {
        console.error(
            "Message history error:",
            error.message
        );
    }
}

// ======================================
// WEBSOCKET CONNECTION
// ======================================

function connectToServer() {
    if (
        connecting ||
        (socket &&
            (socket.readyState === WebSocket.OPEN ||
             socket.readyState === WebSocket.CONNECTING))
    ) {
        return;
    }

    connecting = true;

    updateConnectionStatus("Connecting...", false);

    socket = new WebSocket(WS_URL);

    // Connection established
    socket.addEventListener("open", () => {
        connecting = false;

        updateConnectionStatus("Connected", true);

        // Identify user to the Node.js server
        socket.send(JSON.stringify({
            type: "join",
            username: username
        }));

        displaySystemMessage(
            "You are connected to ChitChat."
        );
    });

    // Receive messages from server
    socket.addEventListener("message", (event) => {
        try {
            const data = JSON.parse(event.data);

            // Chat message
            if (data.type === "message") {
                displayMessage(data);
            }

            // Online users update
            if (data.type === "users") {
                displayOnlineUsers(data.users);
            }

        } catch (error) {
            console.error(
                "Unable to process server message:",
                error
            );
        }
    });

    // Connection closed
    socket.addEventListener("close", () => {
        connecting = false;

        updateConnectionStatus("Disconnected", false);

        displayOnlineUsers([]);

        displaySystemMessage(
            "Connection to the server was closed."
        );
    });

    // Connection error
    socket.addEventListener("error", (error) => {
        connecting = false;

        console.error("WebSocket error:", error);

        updateConnectionStatus("Connection error", false);
    });
}

// ======================================
// SEND CHAT MESSAGE
// ======================================

messageForm.addEventListener("submit", (event) => {
    event.preventDefault();

    const message = messageInput.value.trim();

    if (!message) {
        return;
    }

    if (!socket || socket.readyState !== WebSocket.OPEN) {
        alert("You are not connected to ChitChat.");
        return;
    }

    // Send message to Node.js server
    socket.send(JSON.stringify({
        type: "message",
        message: message
    }));

    messageInput.value = "";

    messageInput.focus();
});

// ======================================
// USERNAME FORM
// ======================================

usernameForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const name = usernameInput.value.trim();

    if (!name) {
        usernameError.textContent =
            "Please enter a username.";

        return;
    }

    if (name.length > 50) {
        usernameError.textContent =
            "Username cannot exceed 50 characters.";

        return;
    }

    usernameError.textContent = "";

    setProfile(name);

    closeUsernameModal();

    // Clear old chat display before loading history
    messagesList.replaceChildren();

    const welcome = document.createElement("div");

    welcome.className = "welcome-message";

    const heading = document.createElement("h3");
    heading.textContent = "Welcome to ChitChat!";

    const description = document.createElement("p");
    description.textContent =
        "Start a conversation with other connected users.";

    welcome.appendChild(heading);
    welcome.appendChild(description);

    messagesList.appendChild(welcome);

    // Load saved messages, then connect
    await loadPreviousMessages();

    connectToServer();
});

// ======================================
// CHANGE USERNAME
// ======================================

changeNameBtn.addEventListener("click", () => {
    // Close the existing connection
    if (socket) {
        socket.close();
    }

    openUsernameModal();
});

// ======================================
// INITIALIZE APPLICATION
// ======================================

async function initializeChitChat() {
    sendButton.disabled = true;

    const savedUsername =
        localStorage.getItem("chitchat_username");

    if (savedUsername && savedUsername.trim()) {
        setProfile(savedUsername.trim());

        closeUsernameModal();

        await loadPreviousMessages();

        connectToServer();

    } else {
        openUsernameModal();
    }
}

// Start application
initializeChitChat();
