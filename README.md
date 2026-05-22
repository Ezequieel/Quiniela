# Sistema de Quiniela (1X2 + Marcador Exacto)

API REST en Node.js + Express + SQL Server para administrar una quiniela de futbol.

## Incluye

- Registro e inicio de sesion con JWT
- Roles `admin` y `user`
- Creacion de jornadas (admin)
- Creacion de partidos por jornada (admin)
- Pronostico por usuario con marcador exacto (el sistema calcula `1X2` automaticamente)
- Carga de resultados oficiales (admin)
- Puntaje automatico:
  - `5` puntos por marcador exacto
  - `2` puntos por acertar solo el resultado `1X2`
  - `0` puntos en caso contrario
- Ranking global y ranking por jornada

## Requisitos

- Node.js 18+
- SQL Server 2019+

## Configuracion

1. Copia variables de entorno:

```powershell
Copy-Item .env.example .env
```

2. Edita `.env` con tus datos de SQL Server:

- `DB_SERVER` (ej. `localhost` o `localhost\MSSQLSERVER01`)
- `DB_PORT` (ej. `1434`, opcional si usas `DB_SERVER` con instancia)
- `DB_NAME` (ej. `quiniela_db`)
- `DB_AUTH_MODE` (`windows` para autenticacion integrada, `sql` para usuario/clave)
- `DB_USER` y `DB_PASSWORD` (solo si `DB_AUTH_MODE=sql`)
- `DB_ODBC_DRIVER` (solo `windows`, por defecto `ODBC Driver 18 for SQL Server`)
- `DB_ENCRYPT` (`false` en local normalmente)
- `DB_TRUST_CERT` (`true` en local normalmente)

Ejemplo para autenticacion de Windows:
- `DB_AUTH_MODE=windows`
- `DB_SERVER=localhost\MSSQLSERVER`
- `DB_PORT=` (vacio)
- `DB_ODBC_DRIVER=ODBC Driver 18 for SQL Server`

## Instalacion

```powershell
npm.cmd install
```

## Inicializar DB y admin

```powershell
npm.cmd run db:init
```

Esto:
- Crea la base de datos si no existe
- Crea las tablas
- Crea un admin por defecto (si no existe)

Admin configurable en `.env`:
- `ADMIN_EMAIL`
- `ADMIN_PASSWORD`

## Ejecutar API

```powershell
npm.cmd run dev
```

o

```powershell
npm.cmd start
```

## Frontend web

La app frontend ya viene integrada en el mismo servidor.

- URL principal: `http://localhost:3000/`
- Health check: `http://localhost:3000/health`

Desde `http://localhost:3000/` los usuarios pueden:
- iniciar sesion o registrarse
- ver jornadas y partidos
- enviar pronosticos
- consultar ranking global y por jornada
- si son admin: crear jornadas, crear partidos y cargar resultados

## Endpoints

### Salud
- `GET /health`

### Auth
- `POST /auth/register`
- `POST /auth/login`
- `GET /auth/me` (Bearer token)

### Jornadas
- `POST /jornadas` (admin)
- `GET /jornadas` (auth)
- `PATCH /jornadas/:id/estatus` (admin, `abierta` o `cerrada`)

### Partidos
- `POST /partidos` (admin)
- `GET /partidos/jornada/:jornadaId` (auth)
- `PATCH /partidos/:id/resultado` (admin)

### Pronosticos
- `POST /pronosticos` (auth)
- `GET /pronosticos/mis-pronosticos/:jornadaId` (auth)

### Ranking
- `GET /ranking/global` (auth)
- `GET /ranking/jornada/:jornadaId` (auth)
