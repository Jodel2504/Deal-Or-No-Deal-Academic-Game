# Deal or No Deal – Academic Edition
## Node.js Server Setup & Deployment Guide

**Author:** Jodel  
**License:** © 2026 JODEL • All Rights Reserved

---

## 📋 Table of Contents
1. [Requirements](#requirements)
2. [Installation](#installation)
3. [Running the Server](#running-the-server)
4. [Offline Mode (Hotspot/LAN)](#offline-mode-hotspotlan)
5. [Online Mode (Remote Deployment)](#online-mode-remote-deployment)
6. [Multiplayer Gameplay](#multiplayer-gameplay)
7. [Troubleshooting](#troubleshooting)

---

## Requirements

- **Node.js** v14.0 or higher ([Download](https://nodejs.org))
- **npm** (comes with Node.js)
- **Modern web browser** (Chrome, Firefox, Edge, Safari)
- **For offline mode:** WiFi hotspot or LAN network

---

## Installation

### Step 1: Extract Files
Place these files in a folder:
```
deal-or-no-deal/
├── server.js
├── package.json
├── DealOrNoDeal_Offline_Hotspot.html
└── README.md
```

### Step 2: Install Dependencies
Open command prompt/terminal in the folder and run:
```bash
npm install
```

This downloads the WebSocket library (`ws`) required for multiplayer.

---

## Running the Server

### Start the Server
```bash
npm start
```

Or simply:
```bash
node server.js
```

You should see:
```
✓ Server running on http://localhost:3000
✓ WebSocket enabled for multiplayer
```

---

## Offline Mode (Hotspot/LAN)

Perfect for classroom use without internet!

### Setup:

1. **Find Your Computer's IP Address**

   **Windows (Command Prompt):**
   ```
   ipconfig
   ```
   Look for "IPv4 Address" (e.g., `192.168.1.5`)

   **Mac/Linux (Terminal):**
   ```
   ifconfig
   ```
   Look for `inet` under your active connection

2. **Connect Students to WiFi**
   - Start a WiFi hotspot on your computer, OR
   - Connect all devices to the same WiFi network

3. **Access the Game**
   - **Teacher Computer:** `http://localhost:3000`
   - **Student Devices:** `http://YOUR_IP:3000`
     - Example: `http://192.168.1.5:3000`

4. **Use Multiplayer Mode**
   - Create a **Room ID** (e.g., `classroom-01`)
   - Create a **Group ID** (e.g., `group-A`)
   - Share room code with students
   - All devices connect to same room and group

---

## Online Mode (Remote Deployment)

Deploy to the internet for remote access.

### Option A: Heroku (Free Tier)

1. **Create Heroku Account** (https://www.heroku.com)

2. **Install Heroku CLI** (https://devcenter.heroku.com/articles/heroku-cli)

3. **Create Procfile**
   ```
   echo "web: node server.js" > Procfile
   ```

4. **Deploy**
   ```bash
   heroku login
   heroku create your-app-name
   git push heroku main
   heroku open
   ```

### Option B: Railway, Render, or Similar

1. Connect your GitHub repo
2. Deploy automatically
3. Access via provided URL

### Option C: Your Own Server

Deploy to your VPS/dedicated server:
```bash
scp -r deal-or-no-deal/ user@your-server.com:/var/www/
ssh user@your-server.com
cd /var/www/deal-or-no-deal
npm install
npm start
```

Use **PM2** to keep the server running:
```bash
npm install -g pm2
pm2 start server.js --name "dond-game"
pm2 startup
pm2 save
```

---

## Multiplayer Gameplay

### Creating a Multiplayer Session:

1. **Teacher/Host Machine:**
   - Open the game: `http://localhost:3000`
   - Click **"🔌 MULTIPLAYER (OFFLINE)"**
   - Choose role: **Host/Group**
   - Server IP: `localhost` (or your IP for LAN)
   - Create **Room ID** & **Group ID**
   - Wait for students to join

2. **Student Machines:**
   - Open game: `http://YOUR_IP:3000`
   - Click **"🔌 MULTIPLAYER (OFFLINE)"**
   - Choose role: **Player**
   - Enter Server IP (teacher's IP)
   - Enter **Room ID** & **Group ID** (from teacher)
   - Enter player name
   - Click **"JOIN GAME"**

3. **Monitor Leaderboard**
   - Teacher sees real-time scores
   - All players synced across network
   - Results saved locally

---

## Troubleshooting

### Server won't start
```
Error: Port 3000 in use
```
**Solution:** Change port in server.js or close other apps:
```bash
node server.js --port 3001
```

### Can't connect to game
```
Connection refused / Timeout
```
**Checklist:**
- [ ] Server is running (`npm start`)
- [ ] Using correct IP address
- [ ] All devices on same WiFi (for LAN)
- [ ] Firewall not blocking port 3000
- [ ] Try `http://` not `https://`

### Windows Firewall Blocking
1. Open **Windows Defender Firewall**
2. Click **"Allow an app"**
3. Find **Node.js** and enable it
4. Restart server

### WebSocket connection fails
- Clear browser cache
- Check browser console (F12 → Console)
- Ensure server is running
- Check network connectivity

### Port Already in Use
**Windows:**
```bash
netstat -ano | findstr :3000
taskkill /PID <PID> /F
```

**Mac/Linux:**
```bash
lsof -i :3000
kill -9 <PID>
```

---

## Server Configuration

### Change Port
Edit `server.js` line 20:
```javascript
const PORT = process.env.PORT || 3000; // Change 3000 to your port
```

### Change Host
Edit `server.js` line 21:
```javascript
const HOST = process.env.HOST || '0.0.0.0';
```

---

## Security Notes

⚠️ **For Classroom Use Only**

- This is **not a production-grade server**
- Do **not** expose to untrusted networks
- Use **only on internal networks** for safety
- For public deployment, add HTTPS, authentication, and validation

---

## Features

✅ Single-player gameplay  
✅ Multiplayer LAN support  
✅ Question bank management  
✅ Real-time score sync  
✅ Error tracking  
✅ Game history  
✅ Mobile-friendly interface  
✅ WebSocket fallback  

---

## Support

For issues or questions:
1. Check this README
2. Check browser console (F12 → Console tab)
3. Check server terminal output
4. Verify network connectivity

---

## Version History

**v1.0.0** (2026)
- Initial release
- Offline hotspot mode
- Online deployment support
- Multiplayer via WebSocket

---

**© 2026 JODEL • All Rights Reserved**

Enjoy the game! 🎮
