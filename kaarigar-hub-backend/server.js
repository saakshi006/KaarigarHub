require('dotenv').config();
const express = require('express');
const cors = require('cors');
const http = require('http');
const { Server } = require('socket.io');
const fs = require('fs');
const path = require('path');

const app = express();
const server = http.createServer(app);

// Create required directories
const uploadDirs = ['uploads/products', 'uploads/profiles'];
uploadDirs.forEach(dir => {
  const dirPath = path.join(__dirname, dir);
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
});

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

const allowedOrigins = (process.env.FRONTEND_URL || process.env.CLIENT_URL || '')
  .split(',')
  .map(origin => origin.trim())
  .filter(Boolean);
const corsOptions = {
  origin: allowedOrigins.length
    ? allowedOrigins
    : ['http://localhost:5500', 'http://127.0.0.1:5500'],
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH']
};

app.use(cors(corsOptions));

const io = new Server(server, {
  cors: corsOptions
});

app.set('io', io);

io.on('connection', (socket) => {
  console.log('User connected: ' + socket.id);

  socket.on('join_room', (data) => {
    socket.join(data.conversation_id);
    console.log(data.user_id + ' joined room: ' + data.conversation_id);
  });

  socket.on('send_message', (data) => {
    socket.to(data.conversation_id).emit('receive_message', data);
    console.log('Message sent in room: ' + data.conversation_id);
  });

  socket.on('typing', (data) => {
    socket.to(data.conversation_id).emit('user_typing', { user_id: data.user_id });
  });

  socket.on('stop_typing', (data) => {
    socket.to(data.conversation_id).emit('user_stop_typing', { user_id: data.user_id });
  });

  socket.on('disconnect', () => {
    console.log('User disconnected: ' + socket.id);
  });
});

app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

app.use('/api/auth', require('./routes/auth'));
app.use('/api/products', require('./routes/products'));
app.use('/api/orders', require('./routes/orders'));
app.use('/api/messages', require('./routes/messages'));
app.use('/api/artisans', require('./routes/artisans'));

app.get('/api/health', (req, res) => {
  res.json({
    status: "OK",
    message: "KaarigarHub API is running",
    timestamp: new Date()
  });
});

app.use('/{*any}', (req, res) => {
  res.status(404).json({ error: "Route not found" });
});

app.use((err, req, res, next) => {
  res.status(500).json({ error: err.message });
});

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`KaarigarHub server running on port ${PORT}`);
});
