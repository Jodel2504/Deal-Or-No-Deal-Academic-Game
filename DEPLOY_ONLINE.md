# 🌐 Free Online Deployment Guide — Deal or No Deal (Academic Edition)

Deploy `DealOrNoDeal_Pro` to any free Node.js hosting provider with WebSocket support. Once deployed, the app **automatically detects** the online URL whenever you open **Host → Multiplayer → Online**, and generates a **Join Link + QR Code** for your students!

---

## Option 1: Render.com (Recommended — Free Tier)
1. Push this folder (`DealOrNoDeal_Pro`) to a GitHub repository.
2. Go to [https://render.com](https://render.com) → **New +** → **Blueprint** (or **Web Service**).
3. Select your repository — Render automatically reads `render.yaml` (`npm install`, `node server.js`, `/health`).
4. Click **Deploy**. You will get a free HTTPS URL like `https://deal-or-no-deal-academic.onrender.com`.
5. Open that URL (or paste it into the Host Online Multiplayer URL box in your Windows/Android app) — the app auto-detects Online mode and creates a scannable **QR Code** and **Shareable Link**!

## Option 2: Koyeb / Railway / Fly.io / Glitch
- **Build Command:** `npm install`
- **Start Command:** `node server.js`
- **Port:** Automatically uses `process.env.PORT` (default `3000`)
- **Health Check:** `/health`

## How Players Join Online
- **With Website (No App Needed):** Scan the Host's QR Code or open the Host's link — they go straight into the room's **Waiting Zone** (Host Setup is locked so only the Host can configure the game).
- **With Phone APK or Laptop App:** Tap **Player Setup**, enter the Host's online URL + 6-digit Room Code, enter Group Name & Student Name(s), and join the Waiting Zone.
