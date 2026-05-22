const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { query, queryOne } = require('../src/db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

router.post('/register', async (req, res) => {
  const { name, email, password } = req.body;

  if (!name || !email || !password) {
    return res.status(400).json({ error: 'name, email y password son obligatorios' });
  }

  if (password.length < 6) {
    return res.status(400).json({ error: 'password debe tener al menos 6 caracteres' });
  }

  const emailNorm = String(email).trim().toLowerCase();

  try {
    const exists = await queryOne('SELECT id FROM dbo.users WHERE email = @email', { email: emailNorm });
    if (exists) {
      return res.status(409).json({ error: 'El email ya esta registrado' });
    }

    const hash = await bcrypt.hash(password, 10);
    const inserted = await query(
      `
        INSERT INTO dbo.users ([name], email, password_hash, [role])
        OUTPUT inserted.id,
               inserted.[name] AS name,
               inserted.email,
               inserted.[role] AS role,
               inserted.created_at
        VALUES (@name, @email, @hash, N'user');
      `,
      {
        name: String(name).trim(),
        email: emailNorm,
        hash,
      }
    );

    return res.status(201).json(inserted.recordset[0]);
  } catch (error) {
    return res.status(500).json({ error: 'Error al registrar usuario', detail: error.message });
  }
});

router.post('/login', async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: 'email y password son obligatorios' });
  }

  const emailNorm = String(email).trim().toLowerCase();

  try {
    const user = await queryOne(
      `
        SELECT id,
               [name] AS name,
               email,
               password_hash,
               [role] AS role,
               created_at
        FROM dbo.users
        WHERE email = @email;
      `,
      { email: emailNorm }
    );

    if (!user) {
      return res.status(401).json({ error: 'Credenciales invalidas' });
    }

    const ok = await bcrypt.compare(password, user.password_hash);
    if (!ok) {
      return res.status(401).json({ error: 'Credenciales invalidas' });
    }

    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role, name: user.name },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
    );

    return res.json({
      token,
      user: { id: user.id, name: user.name, email: user.email, role: user.role },
    });
  } catch (error) {
    return res.status(500).json({ error: 'Error al iniciar sesion', detail: error.message });
  }
});

router.get('/me', requireAuth, async (req, res) => {
  try {
    const user = await queryOne(
      `
        SELECT id,
               [name] AS name,
               email,
               [role] AS role,
               created_at
        FROM dbo.users
        WHERE id = @id;
      `,
      { id: req.user.id }
    );

    if (!user) {
      return res.status(404).json({ error: 'Usuario no encontrado' });
    }

    return res.json(user);
  } catch (error) {
    return res.status(500).json({ error: 'Error al obtener perfil', detail: error.message });
  }
});

module.exports = router;
