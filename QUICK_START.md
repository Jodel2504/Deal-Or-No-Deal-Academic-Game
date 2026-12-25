# Deal or No Deal – Quick Start Guide
## For Teachers

**© 2026 JODEL • All Rights Reserved**

---

## ⚡ 5-Minute Setup

### 1️⃣ Install Node.js
- Download from https://nodejs.org (LTS version)
- Install and restart your computer

### 2️⃣ Extract Files
Extract all files to a folder:
```
deal-or-no-deal/
├── server.js
├── package.json
├── DealOrNoDeal_Offline_Hotspot.html
├── start-server.bat (Windows)
├── start-server.sh (Mac/Linux)
└── README.md
```

### 3️⃣ Start Server

**Windows:** Double-click `start-server.bat`  
**Mac/Linux:** Double-click `start-server.sh` (or run in terminal: `bash start-server.sh`)

You should see:
```
✓ Server running on http://localhost:3000
```

### 4️⃣ Open Game
- **Your Computer:** `http://localhost:3000`
- **Student Devices:** `http://YOUR_IP:3000`

---

## 🌐 Finding Your IP Address

**Windows:**
1. Right-click Start menu → "Run"
2. Type: `cmd` and press Enter
3. Type: `ipconfig`
4. Look for "IPv4 Address" (e.g., `192.168.1.5`)

**Mac:**
1. Open Terminal
2. Type: `ifconfig`
3. Look for "inet" (e.g., `192.168.1.5`)

---

## 📱 Multiplayer Setup

### For Hotspot/LAN (No Internet Needed)

1. **Create WiFi Hotspot on Your Computer**
   - Windows: Settings → Mobile Hotspot
   - Mac: System Preferences → Sharing → Internet Sharing

2. **Connect All Student Devices** to your hotspot

3. **Open Game**
   - Your computer: `http://localhost:3000`
   - Student devices: `http://YOUR_IP:3000`
   - Example: `http://192.168.1.5:3000`

4. **Play Multiplayer**
   - Click "🔌 MULTIPLAYER (OFFLINE)" on your device
   - Create a Room ID: `classroom-01`
   - Create a Group ID: `group-A`
   - Students enter same Room & Group IDs
   - Click "JOIN GAME"

---

## ⚠️ Troubleshooting

| Problem | Solution |
|---------|----------|
| Server won't start | Install Node.js, restart computer |
| Can't connect from students | Check IP address, ensure same WiFi |
| "Connection refused" | Check server is running (should see green checkmarks) |
| Port 3000 in use | Restart computer or use different port |
| Firewall blocking | Allow Node.js in Windows Firewall |

---

## 🎮 Game Features

✅ 28 built-in questions (Physics & Math)  
✅ Customizable question sets  
✅ Multiplayer scoring  
✅ Error tracking  
✅ Real-time score sync  
✅ Mobile-friendly  
✅ Works offline!  

---

## 📊 File Descriptions

| File | Purpose |
|------|---------|
| `server.js` | Main Node.js server (runs the game) |
| `package.json` | Dependencies list (for npm) |
| `DealOrNoDeal_Offline_Hotspot.html` | Game interface (all-in-one) |
| `start-server.bat` | Quick start for Windows |
| `start-server.sh` | Quick start for Mac/Linux |
| `README.md` | Full documentation |
| `.env.example` | Server configuration template |

---

## 🚀 Next Steps

1. Install Node.js
2. Extract files to a folder
3. Run `start-server.bat` (Windows) or `start-server.sh` (Mac/Linux)
4. Open `http://localhost:3000` in browser
5. Enjoy!

---

## 💡 Tips for Teachers

- **Test first:** Run the game on your computer before class
- **IP address:** Write it down for students (e.g., 192.168.1.5)
- **Question sets:** Customize for your curriculum
- **Results:** Saved to browser (localStorage)
- **Network:** LAN mode works WITHOUT internet

---

**Need help?** Check the full README.md for detailed setup instructions.

**© 2026 JODEL • All Rights Reserved**
