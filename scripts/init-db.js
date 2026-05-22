require('dotenv').config();
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const { sql, buildConfig, query, closePool } = require('../src/db');

async function logWindowsDriverDetailsIfNeeded(error) {
  const authMode = String(process.env.DB_AUTH_MODE || '').trim().toLowerCase();
  if (authMode !== 'windows') return;
  if (!error || error.message !== '[object Object]') return;

  try {
    const msnodesqlv8 = require('msnodesqlv8');
    const config = buildConfig('master');
    const conn = config.connectionString;

    await new Promise((resolve) => {
      msnodesqlv8.open(conn, (driverErr, db) => {
        if (driverErr) {
          console.error('Detalle driver ODBC:', driverErr);
          resolve();
          return;
        }

        db.close(() => resolve());
      });
    });
  } catch (detailError) {
    console.error('No fue posible obtener detalle ODBC:', detailError.message || detailError);
  }
}

async function ensureDatabaseExists() {
  const dbName = process.env.DB_NAME || 'quiniela_db';
  const masterConfig = buildConfig('master');

  const pool = await new sql.ConnectionPool(masterConfig).connect();
  try {
    await pool
      .request()
      .input('dbName', sql.NVarChar, dbName)
      .query(`
        IF DB_ID(@dbName) IS NULL
        BEGIN
          DECLARE @createDbSql NVARCHAR(MAX) = N'CREATE DATABASE ' + QUOTENAME(@dbName);
          EXEC(@createDbSql);
        END;
      `);
  } finally {
    await pool.close();
  }
}

async function init() {
  await ensureDatabaseExists();

  const schemaPath = path.join(__dirname, '..', 'db', 'schema.sql');
  const schemaSql = fs.readFileSync(schemaPath, 'utf8');
  await query(schemaSql);

  const adminEmail = (process.env.ADMIN_EMAIL || 'admin@quiniela.local').toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD || 'Admin12345';
  const hash = await bcrypt.hash(adminPassword, 10);

  await query(
    `
      IF NOT EXISTS (SELECT 1 FROM dbo.users WHERE email = @email)
      BEGIN
        INSERT INTO dbo.users ([name], email, password_hash, [role])
        VALUES (N'Administrador', @email, @hash, N'admin');
      END;
    `,
    { email: adminEmail, hash }
  );

  console.log('Base de datos SQL Server inicializada correctamente.');
  console.log(`Admin: ${adminEmail}`);

  await closePool();
}

init().catch(async (error) => {
  console.error('Error al inicializar DB:', error);
  await logWindowsDriverDetailsIfNeeded(error);
  await closePool();
  process.exit(1);
});
