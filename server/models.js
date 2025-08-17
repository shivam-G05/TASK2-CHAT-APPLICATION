// server/models.js
const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  username: { type: String, unique: true, index: true, required: true },
  passwordHash: { type: String, required: true },
}, { timestamps: true });

const messageSchema = new mongoose.Schema({
  room: { type: String, index: true, default: 'global' },
  senderId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  senderName: { type: String, required: true },
  content: { type: String, required: true },
}, { timestamps: true });

const User = mongoose.model('User', userSchema);
const Message = mongoose.model('Message', messageSchema);

module.exports = { User, Message };
