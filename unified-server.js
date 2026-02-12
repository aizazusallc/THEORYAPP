const express = require('express');
const { createProxyMiddleware } = require('http-proxy-middleware');
const path = require('path');

const app = express();
const PORT = 3002;

// Serve admin panel static files at /admin route
app.use('/admin', express.static(path.join(__dirname, 'admin-dashboard/dist')));

// Handle admin panel routes (for React Router) - catch all admin routes
app.get('/admin*', (req, res) => {
  res.sendFile(path.join(__dirname, 'admin-dashboard/dist/index.html'));
});

// Proxy API requests to backend
app.use('/api', createProxyMiddleware({
  target: 'http://localhost:8001',
  changeOrigin: true,
}));

// Proxy everything else to Expo frontend
app.use('/', createProxyMiddleware({
  target: 'http://localhost:3000',
  changeOrigin: true,
  ws: true, // Enable WebSocket proxying for Expo
}));

app.listen(PORT, '0.0.0.0', () => {
  console.log(`✓ Unified server running on port ${PORT}`);
  console.log(`  - Mobile App: http://localhost:${PORT}/`);
  console.log(`  - Admin Panel: http://localhost:${PORT}/admin`);
  console.log(`  - API: http://localhost:${PORT}/api`);
});
