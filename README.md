# Transfer X

Transfer X is a simple web app for sending files straight from one device to another using a 6-digit code or a QR code.

Instead of uploading your files to a cloud server first, it connects both browsers directly with **WebRTC DataChannel** and streams the files in small chunks. **Socket.IO** only steps in for a moment to help the two devices find each other, and **MongoDB** stores active room codes and transfer history.

---

## What It Can Do

- **Direct file sharing** — Send one file or multiple files at once without storing them on a server.
- **6-digit code & QR sharing** — Share a short code, a direct link, or let the other device scan the QR code with its camera.
- **Any file type** — Photos, videos, PDFs, spreadsheets, audio files, zip archives, and more.
- **Smooth chunked transfers** — Files are sent in 64 KB chunks with flow control so large transfers stay steady.
- **Live progress view** — Shows percentage, speed, and estimated time remaining while files move.
- **Easy downloads** — Download files one by one, preview images/audio/video right away, or save multiple files together as a ZIP.
- **Transfer history** — Saves sent and received transfer logs in MongoDB.

---

## Project Structure

```text
├── backend/
│   ├── config/
│   │   └── db.js              # MongoDB connection setup
│   ├── models/
│   │   ├── Room.js            # Active 6-digit rooms (auto-expire after 15 mins)
│   │   └── Transfer.js        # Mongoose schema for transfer history
│   ├── routes/
│   │   └── apiRoutes.js       # /api/health, /api/transfers, /api/rooms/:code
│   ├── sockets/
│   │   └── signaling.js       # Socket.IO events that pair sender & receiver
│   ├── .env.example           # Standalone backend env template
│   ├── package.json           # Runs nodemon index.js on port 8000
│   └── index.js              # Express & Socket.IO server entry
├── frontend/
│   ├── public/
│   │   └── og-image.jpg       # Link preview thumbnail
│   ├── src/
│   │   ├── components/        # Navbar, Sender, Receiver, OTP, QR, History UI
│   │   ├── hooks/             # useSender, useReceiver, useSocket
│   │   ├── utils/             # formatters, iceServers, webrtc helpers
│   │   ├── App.jsx            # Main layout and tab switcher
│   │   ├── index.css          # Tailwind CSS styles and font setup
│   │   └── main.jsx           # React entry point
│   ├── index.html             # HTML shell & meta tags
│   ├── package.json           # Runs Vite dev server on port 5173
│   └── vite.config.js         # Vite proxy to backend port 8000
├── .env.example               # Sample root environment variables
├── package.json               # Root scripts for combined preview & production build
├── vite.config.js             # Root Vite config building into dist/
└── README.md
```

---

## Running It Locally (Separate Frontend & Backend)

You just need **Node.js 18+** (or Bun).

### 1. Start the Backend (Port 8000 with nodemon)
```bash
cd backend
npm install
npm run dev
```
Make sure `MONGO_URI` is set in `backend/.env` (or in the root `.env`). You'll see:
```text
MongoDB connected
Server is running on port 8000
Socket.IO server is ready
```

### 2. Start the Frontend (Port 5173 with Vite)
In a second terminal:
```bash
cd frontend
npm install
npm run dev
```
Vite will print your local URL: `http://localhost:5173`, and automatically proxy `/api` and `/socket.io` requests to the backend on port `8000`.

### Single-Command Option (from project root)
You can also run both from the root folder on port `3000`:
```bash
npm install
npm run dev
```
Or run them separately from root after `npm install`:
```bash
npm run dev:backend   # nodemon on port 8000
npm run dev:frontend  # Vite on port 5173
```

---

## How to Share a File

1. Open Transfer X on the **Send** tab and pick one or more files.
2. Copy the 6-digit code, share the link, or show the QR code.
3. On the other device, switch to the **Receive** tab and type the code (or scan the QR code).
4. Wait a few seconds for the browsers to connect, watch the progress bar fill up, and click **Download**.

---

## How It Works Under the Hood

1. When the sender picks files, the backend creates a temporary room with a unique 6-digit code (valid for 15 minutes).
2. When the receiver joins with that code, Socket.IO passes the WebRTC handshake messages (`offer`, `answer`, and ICE candidates) between the two browsers.
3. Once connected, the file streams directly over a WebRTC DataChannel in 64 KB chunks—nothing passes through the server or database.
4. When the transfer finishes, the receiver rebuilds the file as a browser download, and a small summary record (file name, size, code, direction, status) is saved to transfer history.

---

## Deploying on Render

Use these settings when deploying as a Node Web Service:

- **Build Command:** `npm install && npm run build`
- **Start Command:** `npm start`
- **Environment Variable:** `MONGO_URI` (required for MongoDB Atlas)

`vite build` compiles the frontend into `dist/`, and `npm start` runs `node backend/index.js`, which serves both the API/Socket.IO server and the built app from the same port.

## Deploying on Vercel

The root `vercel.json` deploys the standalone `frontend/` Vite app and `backend/` Express server as services in one project. Set the Vercel project's Root Directory to the repository root so Vercel reads this file. The frontend is public at `/`; `/api/*` and `/socket.io/*` route to the backend on the same domain.

Set `MONGO_URI` in the Vercel project environment variables to a MongoDB replica set or sharded cluster. Vercel uses the MongoDB Socket.IO adapter to relay signaling events between backend function instances, and MongoDB change streams require one of those cluster types. The local standalone MongoDB setup can still be used for `npm run dev`.

If the frontend and backend are deployed as separate Vercel projects instead, set `VITE_API_URL` in the frontend project's environment variables to the backend deployment origin, and set `CLIENT_URL` in the backend project to the frontend deployment origin. Redeploy the frontend after changing `VITE_API_URL` because Vite embeds it during the build.

Run `vercel dev` from the repository root to develop the services together.
