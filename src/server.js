require('dotenv').config();
const express = require('express');
const path = require('path');
const { query } = require('./db');
const authRoutes = require('../routes/auth.routes');
const jornadasRoutes = require('../routes/jornadas.routes');
const partidosRoutes = require('../routes/partidos.routes');
const pronosticosRoutes = require('../routes/pronosticos.routes');
const rankingRoutes = require('../routes/ranking.routes');

const app = express();
const publicDir = path.join(__dirname, '..', 'public');

app.use(express.static(publicDir));
app.use(express.json());

app.get('/health', async (_req, res) => {
  try {
    await query('SELECT 1 AS ok;');
    return res.json({ ok: true, service: 'quiniela-api' });
  } catch (error) {
    return res.status(500).json({ ok: false, error: error.message });
  }
});

app.use('/auth', authRoutes);
app.use('/jornadas', jornadasRoutes);
app.use('/partidos', partidosRoutes);
app.use('/pronosticos', pronosticosRoutes);
app.use('/ranking', rankingRoutes);

app.use((req, res) => {
  res.status(404).json({ error: 'Ruta no encontrada' });
});

const PORT = Number(process.env.PORT || 3000);
app.listen(PORT, () => {
  console.log(`Quiniela API escuchando en puerto ${PORT}`);
});
