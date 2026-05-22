const express = require('express');
const { query } = require('../src/db');
const { requireAuth, requireAdmin } = require('../middleware/auth');

const router = express.Router();

router.post('/', requireAuth, requireAdmin, async (req, res) => {
  const { nombre, fechaInicio, fechaCierre } = req.body;

  if (!nombre) {
    return res.status(400).json({ error: 'nombre es obligatorio' });
  }

  try {
    const result = await query(
      `
        INSERT INTO dbo.jornadas (nombre, fecha_inicio, fecha_cierre, estatus)
        OUTPUT inserted.id,
               inserted.nombre,
               inserted.fecha_inicio,
               inserted.fecha_cierre,
               inserted.estatus,
               inserted.created_at
        VALUES (@nombre, @fechaInicio, @fechaCierre, N'abierta');
      `,
      {
        nombre: String(nombre).trim(),
        fechaInicio: fechaInicio || null,
        fechaCierre: fechaCierre || null,
      }
    );

    return res.status(201).json(result.recordset[0]);
  } catch (error) {
    return res.status(500).json({ error: 'Error al crear jornada', detail: error.message });
  }
});

router.get('/', requireAuth, async (_req, res) => {
  try {
    const result = await query('SELECT * FROM dbo.jornadas ORDER BY id DESC;');
    return res.json(result.recordset);
  } catch (error) {
    return res.status(500).json({ error: 'Error al listar jornadas', detail: error.message });
  }
});

router.patch('/:id/estatus', requireAuth, requireAdmin, async (req, res) => {
  const { estatus } = req.body;

  if (!['abierta', 'cerrada'].includes(estatus)) {
    return res.status(400).json({ error: "estatus debe ser 'abierta' o 'cerrada'" });
  }

  try {
    const result = await query(
      `
        UPDATE dbo.jornadas
        SET estatus = @estatus
        OUTPUT inserted.id,
               inserted.nombre,
               inserted.fecha_inicio,
               inserted.fecha_cierre,
               inserted.estatus,
               inserted.created_at
        WHERE id = @id;
      `,
      {
        id: Number(req.params.id),
        estatus,
      }
    );

    if (result.recordset.length === 0) {
      return res.status(404).json({ error: 'Jornada no encontrada' });
    }

    return res.json(result.recordset[0]);
  } catch (error) {
    return res.status(500).json({ error: 'Error al actualizar estatus', detail: error.message });
  }
});

module.exports = router;
