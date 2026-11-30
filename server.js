/**
 * Retro Foil Fencing '84 Server (server.js)
 * High-performance Express server on port 8080.
 * Serves static frontend files and health endpoints /healthz and /livez.
 */

const express = require('express');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 8080;

// Health check endpoints for Cloud Run / Kubernetes
app.get('/healthz', (req, res) => {
  res.status(200).json({ status: 'ok', uptime: process.uptime() });
});

app.get('/livez', (req, res) => {
  res.status(200).json({ status: 'ok' });
});

// Serve static frontend assets from public/
const publicDir = path.join(__dirname, 'public');
app.use(express.static(publicDir));

// Fallback index.html for demo navigation
app.get('*', (req, res) => {
  res.sendFile(path.join(publicDir, 'index.html'));
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`[Foil Master '84] Fencing server listening on http://0.0.0.0:${PORT}`);
});
