const express = require('express');
const { query } = require('../src/db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

router.get('/global', requireAuth, async (_req, res) => {
  try {
    const result = await query(`
      SELECT u.id AS user_id,
             u.[name] AS name,
             u.email,
             ISNULL(SUM(pj.puntos_totales), 0) AS puntos_globales
      FROM dbo.users u
      LEFT JOIN dbo.puntos_jornada pj ON pj.user_id = u.id
      GROUP BY u.id, u.[name], u.email
      ORDER BY puntos_globales DESC, u.[name] ASC;
    `);

    return res.json(result.recordset);
  } catch (error) {
    return res.status(500).json({ error: 'Error al obtener ranking global', detail: error.message });
  }
});

router.get('/jornada/:jornadaId', requireAuth, async (req, res) => {
  try {
    const result = await query(
      `
        SELECT u.id AS user_id,
               u.[name] AS name,
               u.email,
               ISNULL(pj.puntos_totales, 0) AS puntos_jornada
        FROM dbo.users u
        LEFT JOIN dbo.puntos_jornada pj
               ON pj.user_id = u.id
              AND pj.jornada_id = @jornadaId
        ORDER BY puntos_jornada DESC, u.[name] ASC;
      `,
      { jornadaId: Number(req.params.jornadaId) }
    );

    return res.json(result.recordset);
  } catch (error) {
    return res.status(500).json({ error: 'Error al obtener ranking por jornada', detail: error.message });
  }
});

module.exports = router;
