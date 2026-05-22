const express = require('express');
const { query, queryOne } = require('../src/db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

function outcomeFromScore(localGoals, awayGoals) {
  if (localGoals > awayGoals) return '1';
  if (localGoals < awayGoals) return '2';
  return 'X';
}

router.post('/', requireAuth, async (req, res) => {
  const { partidoId, localGolesPick, visitaGolesPick } = req.body;

  if (partidoId === undefined || localGolesPick === undefined || visitaGolesPick === undefined) {
    return res.status(400).json({ error: 'partidoId, localGolesPick y visitaGolesPick son obligatorios' });
  }

  const localPick = Number(localGolesPick);
  const visitaPick = Number(visitaGolesPick);
  const partidoIdNum = Number(partidoId);

  if (Number.isNaN(partidoIdNum) || Number.isNaN(localPick) || Number.isNaN(visitaPick)) {
    return res.status(400).json({ error: 'partidoId, localGolesPick y visitaGolesPick deben ser numericos' });
  }

  if (localPick < 0 || visitaPick < 0) {
    return res.status(400).json({ error: 'Los goles pronosticados no pueden ser negativos' });
  }

  try {
    const partido = await queryOne('SELECT * FROM dbo.partidos WHERE id = @partidoId;', {
      partidoId: partidoIdNum,
    });

    if (!partido) {
      return res.status(404).json({ error: 'Partido no encontrado' });
    }

    const jornada = await queryOne('SELECT estatus FROM dbo.jornadas WHERE id = @jornadaId;', {
      jornadaId: partido.jornada_id,
    });

    if (!jornada) {
      return res.status(404).json({ error: 'Jornada no encontrada' });
    }

    if (jornada.estatus !== 'abierta') {
      return res.status(400).json({ error: 'La jornada esta cerrada para pronosticos' });
    }

    const matchDate = new Date(partido.fecha_partido).getTime();
    if (Date.now() >= matchDate) {
      return res.status(400).json({ error: 'El partido ya inicio o finalizo; no puedes pronosticar' });
    }

    const pick1x2 = outcomeFromScore(localPick, visitaPick);

    const result = await query(
      `
        MERGE dbo.pronosticos AS target
        USING (SELECT @userId AS user_id, @partidoId AS partido_id) AS source
          ON target.user_id = source.user_id
         AND target.partido_id = source.partido_id
        WHEN MATCHED THEN
          UPDATE SET pick_1x2 = @pick,
                     local_goles_pick = @localPick,
                     visita_goles_pick = @visitaPick,
                     updated_at = SYSUTCDATETIME()
        WHEN NOT MATCHED THEN
          INSERT (user_id, partido_id, pick_1x2, local_goles_pick, visita_goles_pick, puntos_obtenidos, created_at, updated_at)
          VALUES (@userId, @partidoId, @pick, @localPick, @visitaPick, 0, SYSUTCDATETIME(), SYSUTCDATETIME())
        OUTPUT inserted.id,
               inserted.user_id,
               inserted.partido_id,
               inserted.pick_1x2,
               inserted.local_goles_pick,
               inserted.visita_goles_pick,
               inserted.puntos_obtenidos,
               inserted.created_at,
               inserted.updated_at;
      `,
      {
        userId: req.user.id,
        partidoId: partidoIdNum,
        pick: pick1x2,
        localPick,
        visitaPick,
      }
    );

    return res.status(201).json(result.recordset[0]);
  } catch (error) {
    return res.status(500).json({ error: 'Error al guardar pronostico', detail: error.message });
  }
});

router.get('/mis-pronosticos/:jornadaId', requireAuth, async (req, res) => {
  try {
    const result = await query(
      `
        SELECT pr.id,
               pr.partido_id,
               pr.pick_1x2,
               pr.local_goles_pick,
               pr.visita_goles_pick,
               pr.puntos_obtenidos,
               pa.local_equipo,
               pa.visita_equipo,
               pa.fecha_partido,
               pa.local_goles_resultado,
               pa.visita_goles_resultado,
               pa.resultado_cargado
        FROM dbo.pronosticos pr
        INNER JOIN dbo.partidos pa ON pa.id = pr.partido_id
        WHERE pr.user_id = @userId
          AND pa.jornada_id = @jornadaId
        ORDER BY pa.fecha_partido ASC;
      `,
      {
        userId: req.user.id,
        jornadaId: Number(req.params.jornadaId),
      }
    );

    return res.json(result.recordset);
  } catch (error) {
    return res.status(500).json({ error: 'Error al listar pronosticos', detail: error.message });
  }
});

module.exports = router;
