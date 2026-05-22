const express = require('express');
const { query, queryOne, runInTransaction } = require('../src/db');
const { requireAuth, requireAdmin } = require('../middleware/auth');
const { calculatePoints } = require('../services/scoring.service');

const router = express.Router();

async function recalculateMatchPoints(transaction, partidoId) {
  const match = await queryOne(
    `
      SELECT id,
             jornada_id,
             local_goles_resultado,
             visita_goles_resultado,
             resultado_cargado
      FROM dbo.partidos
      WHERE id = @partidoId;
    `,
    { partidoId },
    transaction
  );

  if (!match || !match.resultado_cargado) {
    return;
  }

  const predictionsResult = await query(
    `
      SELECT id,
             user_id,
             local_goles_pick,
             visita_goles_pick
      FROM dbo.pronosticos
      WHERE partido_id = @partidoId;
    `,
    { partidoId },
    transaction
  );

  for (const prediction of predictionsResult.recordset) {
    const points = calculatePoints(
      prediction.local_goles_pick,
      prediction.visita_goles_pick,
      match.local_goles_resultado,
      match.visita_goles_resultado
    );

    await query(
      `
        UPDATE dbo.pronosticos
        SET puntos_obtenidos = @points,
            updated_at = SYSUTCDATETIME()
        WHERE id = @id;
      `,
      { points, id: prediction.id },
      transaction
    );
  }

  const totalsResult = await query(
    `
      SELECT pr.user_id,
             ISNULL(SUM(pr.puntos_obtenidos), 0) AS total
      FROM dbo.pronosticos pr
      INNER JOIN dbo.partidos pa ON pa.id = pr.partido_id
      WHERE pa.jornada_id = @jornadaId
      GROUP BY pr.user_id;
    `,
    { jornadaId: match.jornada_id },
    transaction
  );

  for (const totalRow of totalsResult.recordset) {
    await query(
      `
        MERGE dbo.puntos_jornada AS target
        USING (SELECT @userId AS user_id, @jornadaId AS jornada_id) AS source
          ON target.user_id = source.user_id
         AND target.jornada_id = source.jornada_id
        WHEN MATCHED THEN
          UPDATE SET puntos_totales = @puntos,
                     updated_at = SYSUTCDATETIME()
        WHEN NOT MATCHED THEN
          INSERT (user_id, jornada_id, puntos_totales, updated_at)
          VALUES (@userId, @jornadaId, @puntos, SYSUTCDATETIME());
      `,
      {
        userId: totalRow.user_id,
        jornadaId: match.jornada_id,
        puntos: totalRow.total,
      },
      transaction
    );
  }
}

router.post('/', requireAuth, requireAdmin, async (req, res) => {
  const { jornadaId, localEquipo, visitaEquipo, fechaPartido } = req.body;

  if (!jornadaId || !localEquipo || !visitaEquipo || !fechaPartido) {
    return res.status(400).json({ error: 'jornadaId, localEquipo, visitaEquipo y fechaPartido son obligatorios' });
  }

  try {
    const jornada = await queryOne('SELECT id FROM dbo.jornadas WHERE id = @jornadaId;', {
      jornadaId: Number(jornadaId),
    });

    if (!jornada) {
      return res.status(404).json({ error: 'Jornada no encontrada' });
    }

    const result = await query(
      `
        INSERT INTO dbo.partidos (jornada_id, local_equipo, visita_equipo, fecha_partido)
        OUTPUT inserted.id,
               inserted.jornada_id,
               inserted.local_equipo,
               inserted.visita_equipo,
               inserted.fecha_partido,
               inserted.local_goles_resultado,
               inserted.visita_goles_resultado,
               inserted.resultado_cargado,
               inserted.created_at
        VALUES (@jornadaId, @localEquipo, @visitaEquipo, @fechaPartido);
      `,
      {
        jornadaId: Number(jornadaId),
        localEquipo: String(localEquipo).trim(),
        visitaEquipo: String(visitaEquipo).trim(),
        fechaPartido,
      }
    );

    return res.status(201).json(result.recordset[0]);
  } catch (error) {
    return res.status(500).json({ error: 'Error al crear partido', detail: error.message });
  }
});

router.get('/jornada/:jornadaId', requireAuth, async (req, res) => {
  try {
    const result = await query(
      'SELECT * FROM dbo.partidos WHERE jornada_id = @jornadaId ORDER BY fecha_partido ASC;',
      { jornadaId: Number(req.params.jornadaId) }
    );
    return res.json(result.recordset);
  } catch (error) {
    return res.status(500).json({ error: 'Error al listar partidos', detail: error.message });
  }
});

router.patch('/:id/resultado', requireAuth, requireAdmin, async (req, res) => {
  const { localGoles, visitaGoles } = req.body;

  if (localGoles === undefined || visitaGoles === undefined) {
    return res.status(400).json({ error: 'localGoles y visitaGoles son obligatorios' });
  }

  try {
    let updatedMatch = null;

    await runInTransaction(async (tx) => {
      const matchId = Number(req.params.id);
      const exists = await queryOne('SELECT id FROM dbo.partidos WHERE id = @id;', { id: matchId }, tx);

      if (!exists) {
        return;
      }

      const updatedResult = await query(
        `
          UPDATE dbo.partidos
          SET local_goles_resultado = @localGoles,
              visita_goles_resultado = @visitaGoles,
              resultado_cargado = 1
          OUTPUT inserted.id,
                 inserted.jornada_id,
                 inserted.local_equipo,
                 inserted.visita_equipo,
                 inserted.fecha_partido,
                 inserted.local_goles_resultado,
                 inserted.visita_goles_resultado,
                 inserted.resultado_cargado,
                 inserted.created_at
          WHERE id = @id;
        `,
        {
          id: matchId,
          localGoles: Number(localGoles),
          visitaGoles: Number(visitaGoles),
        },
        tx
      );

      updatedMatch = updatedResult.recordset[0] || null;

      if (updatedMatch) {
        await recalculateMatchPoints(tx, matchId);
      }
    });

    if (!updatedMatch) {
      return res.status(404).json({ error: 'Partido no encontrado' });
    }

    return res.json(updatedMatch);
  } catch (error) {
    return res.status(500).json({ error: 'Error al cargar resultado', detail: error.message });
  }
});

module.exports = router;
