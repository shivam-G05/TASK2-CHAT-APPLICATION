// server/server.js
require('dotenv').config();
const express = require('express');
const http = require('http');
const cors = require('cors');
const mongoose = require('mongoose');
const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');

const { User, Message } = require('./models');
const { sign, hashPassword, comparePassword, authMiddleware } = require('./auth');

const app = express();
app.use(cors({ origin: process.env.CLIENT_ORIGIN, credentials: true }));
app.use(express.json());

// DB
mongoose.connect(process.env.MONGO_URI)
  .then(() => console.log('Mongo connected'))
  .catch((e) => { console.error('Mongo error', e); process.exit(1); });

/** Auth Routes **/
app.post('/api/auth/register', async (req, res) => {
  try {
    const { username, password } = req.body || {};
    if (!username || !password) return res.status(400).json({ error: 'Missing fields' });
    const passwordHash = await hashPassword(password);
    const user = await User.create({ username, passwordHash });
    const token = sign(user, process.env.JWT_SECRET);
    res.json({ token, user: { id: user._id, username: user.username } });
  } catch (e) {
    if (e.code === 11000) return res.status(409).json({ error: 'Username taken' });
    console.error(e);
    res.status(500).json({ error: 'Server error' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  const { username, password } = req.body || {};
  const user = await User.findOne({ username });
  if (!user) return res.status(401).json({ error: 'Invalid credentials' });
  const ok = await comparePassword(password, user.passwordHash);
  if (!ok) return res.status(401).json({ error: 'Invalid credentials' });
  const token = sign(user, process.env.JWT_SECRET);
  res.json({ token, user: { id: user._id, username: user.username } });
});

/** Messages (protected) **/
app.get('/api/messages/:room', authMiddleware(process.env.JWT_SECRET), async (req, res) => {
  const room = req.params.room || 'global';
  const msgs = await Message.find({ room }).sort({ createdAt: -1 }).limit(50).lean();
  res.json(msgs.reverse());
});

const server = http.createServer(app);

/** Socket.IO **/
const io = new Server(server, {
  cors: { origin: process.env.CLIENT_ORIGIN, methods: ['GET', 'POST'] }
});

// Socket auth with JWT
io.use((socket, next) => {
  try {
    const token = socket.handshake.auth?.token;
    if (!token) return next(new Error('No token'));
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    socket.user = { id: payload.id, username: payload.username };
    next();
  } catch (e) {
    next(new Error('Unauthorized'));
  }
});

const onlineUsers = new Map(); // userId -> Set(socketIds)

io.on('connection', (socket) => {
  const { id: userId, username } = socket.user;
  if (!onlineUsers.has(userId)) onlineUsers.set(userId, new Set());
  onlineUsers.get(userId).add(socket.id);

  socket.join('global');

  io.emit('users:online', [...onlineUsers.keys()]);

  socket.on('room:join', (room) => {
    [...socket.rooms].forEach(r => r !== socket.id && socket.leave(r));
    socket.join(room || 'global');
    socket.emit('room:joined', room || 'global');
  });

  socket.on('typing', ({ room, isTyping }) => {
    socket.to(room || 'global').emit('typing', { username, isTyping });
  });

  socket.on('message:send', async ({ room, content }) => {
    if (!content || !content.trim()) return;
    const doc = await Message.create({
      room: room || 'global',
      senderId: userId,
      senderName: username,
      content: content.trim()
    });
    io.to(room || 'global').emit('message:new', {
      _id: doc._id,
      room: doc.room,
      senderId: doc.senderId,
      senderName: doc.senderName,
      content: doc.content,
      createdAt: doc.createdAt
    });
  });

  socket.on('disconnect', () => {
    if (onlineUsers.has(userId)) {
      onlineUsers.get(userId).delete(socket.id);
      if (onlineUsers.get(userId).size === 0) onlineUsers.delete(userId);
    }
    io.emit('users:online', [...onlineUsers.keys()]);
  });
});

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => console.log('Server listening on', PORT));
