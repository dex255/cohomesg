/**
 * CoHome SG — Local Development Server
 * Run: node server.js
 * Then open: http://localhost:3000
 */

const express = require('express');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;
const ROOT = __dirname;

// ── Custom Routes (must come before static middleware) ──

// ── Route: /admin ──
app.get('/admin', (req, res) => {
  res.sendFile(path.join(ROOT, 'admin', 'index.html'));
});

// ── Route: /room and sub-paths ──
app.get('/room', (req, res) => {
  res.sendFile(path.join(ROOT, 'room', 'index.html'));
});
app.get(/^\/room\/[^.]+$/, (req, res) => {
  res.sendFile(path.join(ROOT, 'room', 'detail.html'));
});

// ── Route: /blog and sub-paths ──
app.get('/blog', (req, res) => {
  res.sendFile(path.join(ROOT, 'blog.html'));
});
app.get(/^\/blog\/[^.]+$/, (req, res) => {
  res.sendFile(path.join(ROOT, 'blog', 'detail.html'));
});

// ── Static Files ──
app.use(express.static(ROOT));

// ── 404 Handler ──
app.use((req, res) => {
  res.status(404).sendFile(path.join(ROOT, '404.html'));
});

app.listen(PORT, () => {
  console.log(`\n✅ CoHome SG running at http://localhost:${PORT}\n`);
  console.log('  → Homepage:     http://localhost:' + PORT);
  console.log('  → Find a Room:  http://localhost:' + PORT + '/room');
  console.log('  → Admin Panel:  http://localhost:' + PORT + '/admin');
  console.log('  → Blog:         http://localhost:' + PORT + '/blog\n');
});
