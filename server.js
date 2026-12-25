/**
 * ============================================================================
 * DEAL OR NO DEAL – ACADEMIC EDITION
 * Node.js Server (Online & Hotspot/LAN Multiplayer + Auto-Detect + Records)
 * ============================================================================
 *
 * AUTHOR: Jodel
 * SUPPORTS:
 *   - Free Online Deployment (Render, Railway, Fly.io, Koyeb, Glitch, Heroku)
 *   - Hotspot / LAN Mode with automatic player detection -> Waiting Zone
 *   - Live Viewing & Anti-Cheat Monitoring
 *   - Persistent Student Records (Group -> Student -> Score + Last Date Entered)
 *
 * ============================================================================
 */

const http = require('http');
const dgram = require('dgram');
const fs = require('fs');
const os = require('os');
const path = require('path');
const WebSocket = require('ws');

// ──────────────────────────────────────────────────────────────────────────
// CONFIG
// ──────────────────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 3000;
const DISCOVERY_PORT = 41234;
const HOST = process.env.HOST || '0.0.0.0';
const HTML_FILE = path.join(__dirname, 'DealOrNoDeal_Offline_Hotspot.html');
const RECORDS_FILE = path.join(__dirname, 'student_records.json');

// ──────────────────────────────────────────────────────────────────────────
// MIME TYPES
// ──────────────────────────────────────────────────────────────────────────
const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.eot': 'application/vnd.ms-fontobject',
  '.otf': 'font/otf',
};

// ──────────────────────────────────────────────────────────────────────────
// PERSISTENT STUDENT RECORDS (Group -> Students -> Score + Last Date)
// ──────────────────────────────────────────────────────────────────────────
let studentRecords = []; // [{ id, groupName, studentName, scoreValue, scoreNum, pts, dealValue, errors, lastDate, lastTimestamp, gamesPlayed }]

function loadRecords() {
  try {
    if (fs.existsSync(RECORDS_FILE)) {
      const raw = fs.readFileSync(RECORDS_FILE, 'utf-8');
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) studentRecords = parsed;
    }
  } catch (e) {
    console.error('[RECORDS] Failed to load:', e.message);
  }
}

function saveRecords() {
  try {
    fs.writeFileSync(RECORDS_FILE, JSON.stringify(studentRecords, null, 2), 'utf-8');
  } catch (e) {
    // On read-only packaged paths (e.g. inside asar), keep in-memory gracefully
    console.warn('[RECORDS] Could not persist to disk:', e.message);
  }
}

function parseNumericScore(val) {
  if (typeof val === 'number' && !isNaN(val)) return val;
  if (!val) return 0;
  const n = parseFloat(String(val).replace(/[^0-9.]/g, ''));
  return isNaN(n) ? 0 : n;
}

function upsertStudentRecord({ groupName, studentNames, scoreValue, pts, dealValue, errors }) {
  const grp = String(groupName || 'Solo / General').trim() || 'Solo / General';
  const namesRaw = Array.isArray(studentNames)
    ? studentNames
    : String(studentNames || grp).split(',');
  const names = namesRaw.map((n) => String(n).trim()).filter(Boolean);
  if (names.length === 0) names.push(grp);

  const now = Date.now();
  const dateStr = new Date(now).toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
  const scoreNum = parseNumericScore(scoreValue);

  for (const studentName of names) {
    const key = `${grp.toLowerCase()}::${studentName.toLowerCase()}`;
    let rec = studentRecords.find((r) => r.key === key);
    if (!rec) {
      rec = {
        key,
        groupName: grp,
        studentName,
        scoreValue: scoreValue || 'Entered',
        scoreNum,
        pts: pts || '—',
        dealValue: dealValue || '—',
        errors: typeof errors === 'number' ? errors : 0,
        lastDate: dateStr,
        lastTimestamp: now,
        gamesPlayed: scoreValue ? 1 : 0,
      };
      studentRecords.push(rec);
    } else {
      rec.groupName = grp;
      rec.studentName = studentName;
      rec.lastDate = dateStr;
      rec.lastTimestamp = now;
      if (scoreValue) {
        rec.gamesPlayed = (rec.gamesPlayed || 0) + 1;
        if (scoreNum >= (rec.scoreNum || 0) || rec.scoreValue === 'Entered') {
          rec.scoreValue = scoreValue;
          rec.scoreNum = scoreNum;
          rec.pts = pts || rec.pts;
          rec.dealValue = dealValue || rec.dealValue;
        }
      }
      if (typeof errors === 'number') rec.errors = errors;
    }
  }
  saveRecords();
}

loadRecords();

// ──────────────────────────────────────────────────────────────────────────
// MULTIPLAYER STATE (in-memory)
// ──────────────────────────────────────────────────────────────────────────
// roomId -> { roomId, mode: 'online'|'hotspot', hostWs, antiCheatEnabled, gameConfig, createdAt, groups: Map }
const rooms = new Map();

function getRoomInfo(room) {
  return {
    roomId: room.roomId,
    mode: room.mode || 'hotspot',
    sections: room.sections || [],
    antiCheatEnabled: room.antiCheatEnabled !== false,
    groups: Array.from(room.groups.values()).map((g) => ({
      id: g.groupId,
      name: g.name,
      sectionName: g.sectionName || g.name,
      studentName: g.studentName || g.name,
      studentNames: g.studentNames || [g.studentName || g.name],
      status: g.status,
      dealValue: g.dealValue,
      finalValue: g.finalValue,
      pts: g.pts,
      errors: g.errors,
      violations: g.violations || 0,
      lastViolation: g.lastViolation || null,
      liveState: g.liveState || null,
      lastUpdate: g.lastUpdate || Date.now(),
    })),
  };
}

function getLatestActiveRoom() {
  let latest = null;
  for (const room of rooms.values()) {
    if (room.hostWs && room.hostWs.readyState === WebSocket.OPEN) {
      if (!latest || (room.createdAt || 0) > (latest.createdAt || 0)) {
        latest = room;
      }
    }
  }
  return latest;
}

function safeSend(ws, payload) {
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function sendError(ws, text) {
  safeSend(ws, { type: 'error', msg: text, message: text });
}

function broadcastToRoom(room, payload, excludeWs = null) {
  if (room.hostWs && room.hostWs !== excludeWs) {
    safeSend(room.hostWs, payload);
  }
  for (const g of room.groups.values()) {
    if (g.ws && g.ws !== excludeWs) {
      safeSend(g.ws, payload);
    }
  }
}

function getLocalIPv4Addresses() {
  const nets = os.networkInterfaces();
  const candidates = [];
  for (const name of Object.keys(nets)) {
    const lname = name.toLowerCase();
    // Skip obvious virtual/VPN/loopback adapters
    if (/virtual|vmware|vbox|hyper-v|vethernet|wsl|docker|tailscale|zerotier|bluetooth|npcap/i.test(lname)) {
      continue;
    }
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal) {
        if (net.address.startsWith('169.254.')) continue; // skip link-local
        // Priority: Windows Mobile Hotspot (192.168.137.x) -> Phone Hotspot (192.168.43.x / 172.20.10.x) -> LAN WiFi (192.168.x.x) -> other private
        let priority = 50;
        if (net.address.startsWith('192.168.137.')) priority = 1;
        else if (/local area connection\*|hotspot|wi-fi direct/i.test(lname)) priority = 2;
        else if (net.address.startsWith('192.168.43.')) priority = 3;
        else if (net.address.startsWith('172.20.10.')) priority = 4;
        else if (net.address.startsWith('192.168.')) priority = 10;
        else if (net.address.startsWith('10.')) priority = 20;
        else if (net.address.startsWith('172.')) priority = 25;
        candidates.push({ address: net.address, priority });
      }
    }
  }
  candidates.sort((a, b) => a.priority - b.priority);
  return candidates.map((c) => c.address);
}

function isCloudDeploymentEnv() {
  return Boolean(
    process.env.RENDER ||
      process.env.RENDER_EXTERNAL_URL ||
      process.env.RAILWAY_STATIC_URL ||
      process.env.RAILWAY_PUBLIC_DOMAIN ||
      process.env.FLY_APP_NAME ||
      process.env.KOYEB_PUBLIC_DOMAIN ||
      process.env.HEROKU_APP_NAME ||
      process.env.PROJECT_DOMAIN ||
      process.env.PUBLIC_URL
  );
}

function getPublicOnlineUrl(req) {
  if (process.env.PUBLIC_URL) return process.env.PUBLIC_URL.replace(/\/+$/, '');
  if (process.env.RENDER_EXTERNAL_URL) return process.env.RENDER_EXTERNAL_URL.replace(/\/+$/, '');
  if (process.env.RAILWAY_PUBLIC_DOMAIN) return `https://${process.env.RAILWAY_PUBLIC_DOMAIN}`;
  if (process.env.KOYEB_PUBLIC_DOMAIN) return `https://${process.env.KOYEB_PUBLIC_DOMAIN}`;
  if (process.env.FLY_APP_NAME) return `https://${process.env.FLY_APP_NAME}.fly.dev`;
  if (req && req.headers && req.headers.host) {
    const host = req.headers.host;
    const isLocal = /^(localhost|127\.|192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/i.test(host);
    if (!isLocal) {
      const proto = req.headers['x-forwarded-proto'] || 'https';
      return `${proto}://${host}`;
    }
  }
  return null;
}

function readJsonBody(req) {
  return new Promise((resolve) => {
    let body = '';
    req.on('data', (c) => {
      body += c;
      if (body.length > 1000000) req.destroy();
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(body || '{}'));
      } catch (e) {
        resolve({});
      }
    });
  });
}

// ──────────────────────────────────────────────────────────────────────────
// HTTP SERVER
// ──────────────────────────────────────────────────────────────────────────
const server = http.createServer(async (req, res) => {
  const parsedUrl = new URL(req.url || '/', 'http://localhost');
  let pathname = decodeURIComponent(parsedUrl.pathname || '/');

  // CORS preflight for API endpoints
  if (req.method === 'OPTIONS' && pathname.startsWith('/api/')) {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    });
    res.end();
    return;
  }

  // Health check for Render / Railway / Fly.io
  if (pathname === '/health' || pathname === '/api/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true, uptime: process.uptime() }));
    return;
  }

  // Server info: LAN/Hotspot IPs + auto-detected Cloud/Online URL
  if (pathname === '/api/server-info') {
    const lanIps = getLocalIPv4Addresses();
    const onlineUrl = getPublicOnlineUrl(req);
    const activeRoom = getLatestActiveRoom();
    res.writeHead(200, {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
    });
    res.end(
      JSON.stringify({
        port: Number(PORT),
        lanIps,
        primaryIp: lanIps[0] || 'localhost',
        urls: lanIps.map((ip) => `http://${ip}:${PORT}`),
        isOnlineDeployment: isCloudDeploymentEnv() || Boolean(onlineUrl),
        onlineUrl,
        activeRoom: activeRoom
          ? {
              roomId: activeRoom.roomId,
              mode: activeRoom.mode,
              antiCheatEnabled: activeRoom.antiCheatEnabled !== false,
            }
          : null,
      })
    );
    return;
  }

  // Active room auto-detection (used by Hotspot players to go straight to Waiting Zone)
  if (pathname === '/api/active-room') {
    const activeRoom = getLatestActiveRoom();
    res.writeHead(200, {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
    });
    res.end(
      JSON.stringify({
        active: Boolean(activeRoom),
        room: activeRoom
          ? {
              roomId: activeRoom.roomId,
              mode: activeRoom.mode,
              sections: activeRoom.sections || [],
              playerCount: activeRoom.groups.size,
              antiCheatEnabled: activeRoom.antiCheatEnabled !== false,
            }
          : null,
      })
    );
    return;
  }

  // UDP LAN/Hotspot Host Discovery (finds PC or Android Host on any subnet, 100% offline)
  if (pathname === '/api/discover-host') {
    discoverHotspotHosts(1400).then((hosts) => {
      res.writeHead(200, {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
      });
      res.end(JSON.stringify({ hosts }));
    });
    return;
  }

  // Fetch sections/groups created by the Host for a specific room
  if (pathname === '/api/room-sections') {
    const reqRoomId = String(parsedUrl.searchParams.get('room') || '').trim().toUpperCase();
    const room = reqRoomId ? rooms.get(reqRoomId) : getLatestActiveRoom();
    res.writeHead(200, {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
    });
    res.end(
      JSON.stringify({
        found: Boolean(room),
        roomId: room ? room.roomId : null,
        sections: room ? room.sections || [] : [],
      })
    );
    return;
  }

  // Student Records API (GET list, POST new/updated record)
  if (pathname === '/api/records') {
    if (req.method === 'POST') {
      const data = await readJsonBody(req);
      upsertStudentRecord(data);
    }
    res.writeHead(200, {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
    });
    res.end(JSON.stringify({ records: studentRecords }));
    return;
  }

  // Default root to main HTML file
  if (pathname === '/' || pathname === '' || pathname === '/index.html') {
    fs.readFile(HTML_FILE, 'utf-8', (err, data) => {
      if (err) {
        console.error('Error reading HTML:', err);
        res.writeHead(500, { 'Content-Type': 'text/plain' });
        res.end('Error loading game');
        return;
      }
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(data);
    });
    return;
  }

  // Prevent path traversal outside __dirname
  const resolvedPath = path.resolve(__dirname, '.' + pathname);
  if (!resolvedPath.startsWith(__dirname + path.sep)) {
    res.writeHead(403, { 'Content-Type': 'text/plain' });
    res.end('Forbidden');
    return;
  }

  const ext = path.extname(resolvedPath).toLowerCase();
  const mimeType = MIME_TYPES[ext] || 'application/octet-stream';

  fs.readFile(resolvedPath, (err, data) => {
    if (err) {
      if (err.code === 'ENOENT' || err.code === 'EISDIR') {
        fs.readFile(HTML_FILE, 'utf-8', (err2, data2) => {
          if (err2) {
            res.writeHead(500, { 'Content-Type': 'text/plain' });
            res.end('Error loading game');
            return;
          }
          res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
          res.end(data2);
        });
      } else {
        res.writeHead(500, { 'Content-Type': 'text/plain' });
        res.end('Server error');
      }
      return;
    }
    res.writeHead(200, { 'Content-Type': mimeType });
    res.end(data);
  });
});

// ──────────────────────────────────────────────────────────────────────────
// WEBSOCKET SERVER
// ──────────────────────────────────────────────────────────────────────────
const wss = new WebSocket.Server({ server });

wss.on('connection', (ws, req) => {
  console.log(`[WS] New connection from ${req.socket.remoteAddress}`);

  ws.on('message', (rawData) => {
    try {
      const msg = JSON.parse(rawData.toString());
      handleMultiplayerMessage(ws, msg);
    } catch (e) {
      console.error('[WS] JSON parse error:', e.message);
      sendError(ws, 'Invalid JSON');
    }
  });

  ws.on('close', () => {
    console.log('[WS] Connection closed');
    cleanupClient(ws);
  });

  ws.on('error', (err) => {
    console.error('[WS] Error:', err.message);
  });
});

/**
 * Handle WebSocket messages from clients
 */
function handleMultiplayerMessage(ws, msg) {
  if (!msg || typeof msg !== 'object') {
    sendError(ws, 'Invalid message');
    return;
  }

  switch (msg.type) {
    case 'host_create':
      handleHostCreate(ws, msg);
      break;

    case 'group_join':
      handleGroupJoin(ws, msg);
      break;

    case 'host_broadcast':
      handleHostBroadcast(ws, msg);
      break;

    case 'group_update':
      handleGroupUpdate(ws, msg);
      break;

    case 'live_state_update':
      handleLiveStateUpdate(ws, msg);
      break;

    case 'anticheat_alert':
      handleAntiCheatAlert(ws, msg);
      break;

    case 'request_room_snapshot':
    case 'sync_request':
      handleSyncRequest(ws, msg);
      break;

    default:
      console.log(`[WS] Unknown message type: ${msg.type}`);
      sendError(ws, `Unknown message type: ${msg.type}`);
  }
}

/**
 * Host creates (or reclaims) a room (online or hotspot) with Host-defined Sections/Groups
 */
function handleHostCreate(ws, msg) {
  const roomId =
    String(msg.roomId || '').trim().toUpperCase() ||
    String(Math.floor(100000 + Math.random() * 900000));
  const mode = msg.mode === 'online' ? 'online' : 'hotspot';
  const sections = Array.isArray(msg.sections)
    ? msg.sections.map((s) => String(s).trim()).filter(Boolean)
    : [];

  let room = rooms.get(roomId);
  if (!room) {
    room = {
      roomId,
      mode,
      sections: sections.length > 0 ? sections : ['Section A', 'Section B', 'Section C'],
      hostWs: ws,
      antiCheatEnabled: msg.antiCheatEnabled !== false,
      gameConfig: null,
      createdAt: Date.now(),
      groups: new Map(),
    };
    rooms.set(roomId, room);
  } else {
    room.hostWs = ws;
    room.mode = mode;
    if (sections.length > 0) room.sections = sections;
    if (msg.antiCheatEnabled !== undefined) {
      room.antiCheatEnabled = Boolean(msg.antiCheatEnabled);
    }
  }

  ws._role = 'host';
  ws._roomId = roomId;

  console.log(`[HOST] Room created (${mode}): ${roomId} · Sections: ${room.sections.join(', ')}`);

  safeSend(ws, {
    type: 'host_created',
    roomId,
    mode: room.mode,
    sections: room.sections,
    info: getRoomInfo(room),
  });
}

/**
 * Individual student joins a room under a Host-created Section/Group
 */
function handleGroupJoin(ws, msg) {
  let roomId = String(msg.roomId || '').trim().toUpperCase();
  let room = roomId ? rooms.get(roomId) : null;

  // Hotspot auto-detect fallback: if no roomId supplied, attach to latest active room
  if (!room && msg.autoDetect) {
    room = getLatestActiveRoom();
    if (room) roomId = room.roomId;
  }

  if (!room) {
    sendError(
      ws,
      roomId
        ? `Room "${roomId}" not found. Ask your host to create it first.`
        : 'No active room found on this host yet. Wait for the host to create a room.'
    );
    return;
  }

  const sectionName = String(msg.sectionName || msg.groupName || 'Section A').trim() || 'Section A';
  const studentName = String(msg.studentName || (Array.isArray(msg.studentNames) ? msg.studentNames[0] : '') || msg.groupName || 'Student').trim() || 'Student';
  const displayName = `${studentName} (${sectionName})`;

  const groupId =
    msg.groupId ||
    `stu_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;

  const existing = room.groups.get(groupId);
  const group = {
    groupId,
    name: displayName,
    sectionName,
    studentName,
    studentNames: [studentName],
    ws,
    status: existing ? existing.status : 'lobby',
    dealValue: existing ? existing.dealValue : null,
    finalValue: existing ? existing.finalValue : null,
    pts: existing ? existing.pts : null,
    errors: existing ? existing.errors : 0,
    violations: existing ? existing.violations : 0,
    lastViolation: existing ? existing.lastViolation : null,
    liveState: existing ? existing.liveState : null,
    lastUpdate: Date.now(),
  };
  if (group.status === 'disconnected') {
    group.status = group.liveState ? 'playing' : 'lobby';
  }

  room.groups.set(groupId, group);

  // Record individual student entry organized under their Section/Group
  upsertStudentRecord({
    groupName: sectionName,
    studentNames: [studentName],
    scoreValue: null,
    pts: null,
    dealValue: null,
    errors: group.errors,
  });

  ws._role = 'group';
  ws._roomId = roomId;
  ws._groupId = groupId;

  console.log(`[STUDENT] "${studentName}" in [${sectionName}] joined room ${roomId}`);

  const roomInfo = getRoomInfo(room);

  safeSend(ws, {
    type: 'group_joined',
    roomId,
    mode: room.mode,
    groupId,
    groupName: sectionName,
    sectionName,
    studentName,
    studentNames: [studentName],
    sections: room.sections || [],
    antiCheatEnabled: room.antiCheatEnabled !== false,
    info: roomInfo,
  });

  broadcastToRoom(
    room,
    {
      type: 'group_joined',
      roomId,
      info: roomInfo,
    },
    ws
  );
}

/**
 * Host broadcasts a command/payload to all players in its room
 */
function handleHostBroadcast(ws, msg) {
  const roomId = String(msg.roomId || ws._roomId || '').trim().toUpperCase();
  const room = rooms.get(roomId);
  if (!room) {
    sendError(ws, 'Room not found for broadcast');
    return;
  }

  const basePayload = msg.payload && typeof msg.payload === 'object' ? msg.payload : {};
  if (basePayload.cmd === 'start_game') {
    room.gameConfig = basePayload;
    if (basePayload.antiCheatEnabled !== undefined) {
      room.antiCheatEnabled = Boolean(basePayload.antiCheatEnabled);
    }
  }

  let sentCount = 0;
  for (const group of room.groups.values()) {
    if (group.ws && group.ws.readyState === WebSocket.OPEN) {
      if (basePayload.cmd === 'start_game') {
        group.status = 'playing';
      }
      safeSend(group.ws, {
        type: 'host_message',
        roomId,
        payload: {
          ...basePayload,
          groupName: group.name,
          studentNames: group.studentNames,
          antiCheatEnabled: room.antiCheatEnabled !== false,
        },
      });
      sentCount++;
    }
  }

  safeSend(room.hostWs, {
    type: 'group_update',
    roomId,
    info: getRoomInfo(room),
  });

  console.log(
    `[HOST] Broadcast (${basePayload.cmd || 'message'}) to ${sentCount} player(s) in room ${roomId}`
  );
}

/**
 * Player reports status/score update
 */
function handleGroupUpdate(ws, msg) {
  const roomId = String(msg.roomId || ws._roomId || '').trim().toUpperCase();
  const groupId = msg.groupId || ws._groupId;

  const room = rooms.get(roomId);
  if (!room) return;

  const group = room.groups.get(groupId);
  if (!group) return;

  if (msg.status !== undefined) group.status = msg.status;
  if (msg.dealValue !== undefined) group.dealValue = msg.dealValue;
  if (msg.finalValue !== undefined) group.finalValue = msg.finalValue;
  if (msg.pts !== undefined) group.pts = msg.pts;
  if (msg.errors !== undefined) group.errors = msg.errors;
  if (msg.liveState !== undefined) group.liveState = msg.liveState;
  group.lastUpdate = Date.now();

  if (msg.status === 'done' || msg.finalValue) {
    upsertStudentRecord({
      groupName: group.sectionName || group.name,
      studentNames: [group.studentName || group.name],
      scoreValue: group.finalValue || group.dealValue,
      pts: group.pts,
      dealValue: group.dealValue,
      errors: group.errors,
    });
  }

  broadcastToRoom(room, {
    type: 'group_update',
    roomId,
    info: getRoomInfo(room),
  });
}

/**
 * Player streams live board/game state for real-time spectator viewing
 */
function handleLiveStateUpdate(ws, msg) {
  const roomId = String(msg.roomId || ws._roomId || '').trim().toUpperCase();
  const groupId = msg.groupId || ws._groupId;

  const room = rooms.get(roomId);
  if (!room) return;

  const group = room.groups.get(groupId);
  if (!group) return;

  group.liveState = {
    ...(msg.liveState || {}),
    updatedAt: Date.now(),
  };
  if (msg.status) group.status = msg.status;
  if (typeof msg.errors === 'number') group.errors = msg.errors;
  group.lastUpdate = Date.now();

  broadcastToRoom(
    room,
    {
      type: 'live_state_broadcast',
      roomId,
      groupId,
      groupName: group.name,
      liveState: group.liveState,
      info: getRoomInfo(room),
    },
    ws
  );
}

/**
 * Player triggered an anti-cheat alert
 */
function handleAntiCheatAlert(ws, msg) {
  const roomId = String(msg.roomId || ws._roomId || '').trim().toUpperCase();
  const groupId = msg.groupId || ws._groupId;

  const room = rooms.get(roomId);
  if (!room) return;

  const group = room.groups.get(groupId);
  if (!group) return;

  group.violations = (group.violations || 0) + 1;
  group.lastViolation = {
    reason: msg.reason || 'Left game window',
    at: new Date().toLocaleTimeString(),
  };
  group.lastUpdate = Date.now();

  broadcastToRoom(room, {
    type: 'anticheat_alert',
    roomId,
    groupId,
    groupName: group.name,
    violations: group.violations,
    reason: group.lastViolation.reason,
    info: getRoomInfo(room),
  });
}

/**
 * Sync request for a host or player
 */
function handleSyncRequest(ws, msg) {
  const roomId = String(msg.roomId || ws._roomId || '').trim().toUpperCase();
  const room = rooms.get(roomId);
  if (!room) {
    safeSend(ws, { type: 'sync_response', info: null });
    return;
  }

  safeSend(ws, {
    type: 'sync_response',
    roomId,
    info: getRoomInfo(room),
  });
}

/**
 * Handle disconnected host or player
 */
function cleanupClient(ws) {
  const roomId = ws._roomId;
  if (!roomId) return;

  const room = rooms.get(roomId);
  if (!room) return;

  if (ws._role === 'group' && ws._groupId) {
    const group = room.groups.get(ws._groupId);
    if (group && group.ws === ws) {
      group.ws = null;
      if (group.status !== 'done' && group.status !== 'deal') {
        group.status = 'disconnected';
      }
      broadcastToRoom(room, {
        type: 'group_disconnected',
        roomId,
        info: getRoomInfo(room),
      });
    }
  } else if (ws._role === 'host' && room.hostWs === ws) {
    room.hostWs = null;
  }
}

// ──────────────────────────────────────────────────────────────────────────
// OFFLINE UDP HOTSPOT DISCOVERY (Port 41234 — works across PC & Android)
// ──────────────────────────────────────────────────────────────────────────
let udpServer = null;
function startUdpDiscoveryResponder() {
  try {
    udpServer = dgram.createSocket({ type: 'udp4', reuseAddr: true });
    udpServer.on('error', (err) => {
      console.warn('[UDP] Discovery responder unavailable:', err.message);
      try { udpServer.close(); } catch (e) {}
      udpServer = null;
    });
    udpServer.on('message', (msg, rinfo) => {
      const text = msg.toString('utf8').trim();
      if (text !== 'DOND_DISCOVER') return;
      const activeRoom = getLatestActiveRoom();
      const lanIps = getLocalIPv4Addresses();
      // Pick the local IP in the same /24 subnet as rinfo.address if possible
      const rPrefix = (rinfo.address || '').split('.').slice(0, 3).join('.');
      const matchedIp = lanIps.find((ip) => ip.startsWith(rPrefix + '.')) || lanIps[0] || '';
      const reply = JSON.stringify({
        dond: true,
        hostType: 'pc',
        ip: matchedIp,
        port: Number(PORT),
        active: Boolean(activeRoom),
        roomId: activeRoom ? activeRoom.roomId : null,
        sections: activeRoom ? activeRoom.sections || [] : [],
        mode: activeRoom ? activeRoom.mode : 'hotspot',
      });
      const buf = Buffer.from(reply, 'utf8');
      udpServer.send(buf, 0, buf.length, rinfo.port, rinfo.address, () => {});
    });
    udpServer.bind(DISCOVERY_PORT, () => {
      try { udpServer.setBroadcast(true); } catch (e) {}
      console.log(`✓ Offline Hotspot UDP Discovery active on port ${DISCOVERY_PORT}`);
    });
  } catch (e) {
    console.warn('[UDP] Failed to start discovery responder:', e.message);
  }
}

function discoverHotspotHosts(timeoutMs = 1400) {
  return new Promise((resolve) => {
    const found = new Map();
    const sock = dgram.createSocket('udp4');
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      try { sock.close(); } catch (e) {}
      const list = Array.from(found.values()).sort((a, b) => (b.active ? 1 : 0) - (a.active ? 1 : 0));
      resolve(list);
    };

    sock.on('error', () => finish());
    sock.on('message', (msg, rinfo) => {
      try {
        const data = JSON.parse(msg.toString('utf8'));
        if (data && data.dond) {
          const ip = data.ip || rinfo.address;
          const port = data.port || 3000;
          const addr = `${ip}:${port}`;
          found.set(addr, {
            addr,
            ip,
            port,
            hostType: data.hostType || 'unknown',
            active: Boolean(data.active),
            roomId: data.roomId || null,
            sections: Array.isArray(data.sections) ? data.sections : [],
            mode: data.mode || 'hotspot',
          });
        }
      } catch (e) {}
    });

    sock.bind(0, () => {
      try { sock.setBroadcast(true); } catch (e) {}
      const probe = Buffer.from('DOND_DISCOVER', 'utf8');
      const targets = new Set(['255.255.255.255', '192.168.137.255', '192.168.43.255', '172.20.10.255']);
      for (const ip of getLocalIPv4Addresses()) {
        const parts = ip.split('.');
        if (parts.length === 4) targets.add(`${parts[0]}.${parts[1]}.${parts[2]}.255`);
      }
      for (const target of targets) {
        try { sock.send(probe, 0, probe.length, DISCOVERY_PORT, target); } catch (e) {}
      }
      setTimeout(finish, timeoutMs);
    });
  });
}

// ──────────────────────────────────────────────────────────────────────────
// START SERVER
// ──────────────────────────────────────────────────────────────────────────
server.listen(PORT, HOST, () => {
  startUdpDiscoveryResponder();
  const lanIps = getLocalIPv4Addresses();
  console.log('\n');
  console.log('╔════════════════════════════════════════════════════════════╗');
  console.log('║   DEAL OR NO DEAL – ACADEMIC EDITION (Node.js Server)     ║');
  console.log('║                    © 2026 JODEL                            ║');
  console.log('╚════════════════════════════════════════════════════════════╝');
  console.log('\n');
  console.log(`✓ Server running on http://${HOST === '0.0.0.0' ? 'localhost' : HOST}:${PORT}`);
  console.log('✓ Online & Hotspot/LAN Multiplayer + Student Records enabled');
  if (lanIps.length > 0) {
    lanIps.forEach((ip) => console.log(`   • Hotspot/LAN: http://${ip}:${PORT}`));
  }
  console.log('\n');
});

function shutdown(signal) {
  console.log(`\n✓ Shutting down gracefully (${signal})...`);
  wss.close(() => {
    server.close(() => {
      process.exit(0);
    });
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
