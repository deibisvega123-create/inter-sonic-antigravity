/**
 * =============================================================================
 * IN-SONIC: SERVIDOR BACKEND REST API + FRONTEND ESTÁTICO
 * =============================================================================
 * - Autenticación y control de acceso (Auth)
 * - CRUD de Usuarios / Clientes ISP
 * - CRUD de Administradores
 * - Ciclo de Facturación Electrónica y Pagos
 * - Catálogo de Planes y Servicios
 * - Sirve la UI React compilada desde /frontend/dist
 * =============================================================================
 */

const express = require('express');
const cors    = require('cors');
const path    = require('path');
require('dotenv').config();

// Base de datos
require('./database/db');

// Rutas
const healthRoutes         = require('./routes/health.routes');
const authRoutes           = require('./routes/auth.routes');
const usuariosRoutes       = require('./routes/usuarios.routes');
const administradoresRoutes = require('./routes/administradores.routes');
const facturasRoutes       = require('./routes/facturas.routes');
const catalogoRoutes       = require('./routes/catalogo.routes');

const app  = express();
const PORT = process.env.PORT || 5000;

// ── MIDDLEWARES GLOBALES ──────────────────────────────────────────────────────
app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));
app.use(express.json());

// ── API REST ──────────────────────────────────────────────────────────────────
app.use('/api',                healthRoutes);
app.use('/api/auth',           authRoutes);
app.use('/api/usuarios',       usuariosRoutes);
app.use('/api/administradores', administradoresRoutes);
app.use('/api/facturas',       facturasRoutes);
app.use('/api/catalogo',       catalogoRoutes);

// ── FRONTEND ESTÁTICO (React build) ──────────────────────────────────────────
const frontendDist = path.resolve(__dirname, '../../frontend/dist');
app.use(express.static(frontendDist, {
  setHeaders: (res, filePath) => {
    if (filePath.endsWith('index.html')) {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    }
  },
}));

// SPA fallback: cualquier ruta que no sea /api devuelve el index.html
app.get('*', (req, res) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.sendFile(path.join(frontendDist, 'index.html'));
});

// ── INICIO DEL SERVIDOR ───────────────────────────────────────────────────────
app.listen(PORT, '127.0.0.1', () => {
  console.log('=======================================================');
  console.log(`🚀 IN-SONIC v3.0  →  http://127.0.0.1:${PORT}`);
  console.log(`📡 API REST       →  http://127.0.0.1:${PORT}/api`);
  console.log(`🩺 Salud          →  http://127.0.0.1:${PORT}/api/health`);
  console.log('=======================================================');
});
