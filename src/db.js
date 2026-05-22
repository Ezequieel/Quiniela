const authMode = String(process.env.DB_AUTH_MODE || 'sql').trim().toLowerCase();
const sql = authMode === 'windows' ? require('mssql/msnodesqlv8') : require('mssql');

let poolPromise;

function envBool(name, defaultValue) {
  const value = process.env[name];
  if (value === undefined) return defaultValue;
  return String(value).trim().toLowerCase() === 'true';
}

function buildConfig(databaseOverride) {
  const database = databaseOverride || process.env.DB_NAME || 'quiniela_db';
  const server = process.env.DB_SERVER || 'localhost';
  const parsedPort = Number(process.env.DB_PORT);
  const port = Number.isFinite(parsedPort) && parsedPort > 0 ? parsedPort : undefined;

  const baseConfig = {
    server,
    database,
    pool: {
      max: 10,
      min: 0,
      idleTimeoutMillis: 30000,
    },
  };

  if (authMode === 'windows') {
    const encrypt = envBool('DB_ENCRYPT', false);
    const trustCert = envBool('DB_TRUST_CERT', true);
    const odbcDriver = process.env.DB_ODBC_DRIVER || 'ODBC Driver 18 for SQL Server';
    const hasInstanceOrPort = server.includes('\\') || server.includes(',');
    const serverPart = hasInstanceOrPort || !port ? server : `${server},${port}`;

    return {
      ...baseConfig,
      options: {
        trustedConnection: true,
        trustServerCertificate: trustCert,
      },
      connectionString: `Driver={${odbcDriver}};Server=${serverPart};Database=${database};Trusted_Connection=Yes;Encrypt=${encrypt ? 'Yes' : 'No'};TrustServerCertificate=${trustCert ? 'Yes' : 'No'};`,
    };
  }

  return {
    ...baseConfig,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    port: port || 1433,
    options: {
      encrypt: envBool('DB_ENCRYPT', false),
      trustServerCertificate: envBool('DB_TRUST_CERT', true),
      enableArithAbort: true,
    },
  };
}

async function getPool() {
  if (!poolPromise) {
    const config = buildConfig();
    const pool = new sql.ConnectionPool(config);
    poolPromise = pool.connect();
  }

  return poolPromise;
}

function bindParams(request, params = {}) {
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined) {
      request.input(key, value);
    }
  }
}

async function query(statement, params = {}, transaction = null) {
  const request = transaction ? new sql.Request(transaction) : (await getPool()).request();
  bindParams(request, params);
  return request.query(statement);
}

async function queryOne(statement, params = {}, transaction = null) {
  const result = await query(statement, params, transaction);
  return result.recordset[0] || null;
}

async function runInTransaction(worker) {
  const pool = await getPool();
  const tx = new sql.Transaction(pool);

  await tx.begin();
  try {
    const output = await worker(tx);
    await tx.commit();
    return output;
  } catch (error) {
    try {
      await tx.rollback();
    } catch {
      // ignore rollback error
    }
    throw error;
  }
}

async function closePool() {
  if (poolPromise) {
    const pool = await poolPromise;
    await pool.close();
    poolPromise = null;
  }
}

module.exports = {
  sql,
  buildConfig,
  getPool,
  query,
  queryOne,
  runInTransaction,
  closePool,
};
