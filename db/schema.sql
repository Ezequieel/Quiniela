IF OBJECT_ID(N'dbo.users', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.users (
    id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
    [name] NVARCHAR(120) NOT NULL,
    email NVARCHAR(160) NOT NULL UNIQUE,
    password_hash NVARCHAR(255) NOT NULL,
    [role] NVARCHAR(20) NOT NULL CONSTRAINT DF_users_role DEFAULT N'user',
    created_at DATETIME2 NOT NULL CONSTRAINT DF_users_created_at DEFAULT SYSUTCDATETIME()
  );
END;

IF OBJECT_ID(N'dbo.jornadas', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.jornadas (
    id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
    nombre NVARCHAR(120) NOT NULL,
    fecha_inicio DATETIME2 NULL,
    fecha_cierre DATETIME2 NULL,
    estatus NVARCHAR(20) NOT NULL CONSTRAINT DF_jornadas_estatus DEFAULT N'abierta',
    created_at DATETIME2 NOT NULL CONSTRAINT DF_jornadas_created_at DEFAULT SYSUTCDATETIME()
  );
END;

IF OBJECT_ID(N'dbo.partidos', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.partidos (
    id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
    jornada_id INT NOT NULL,
    local_equipo NVARCHAR(120) NOT NULL,
    visita_equipo NVARCHAR(120) NOT NULL,
    fecha_partido DATETIME2 NOT NULL,
    local_goles_resultado INT NULL,
    visita_goles_resultado INT NULL,
    resultado_cargado BIT NOT NULL CONSTRAINT DF_partidos_resultado_cargado DEFAULT 0,
    created_at DATETIME2 NOT NULL CONSTRAINT DF_partidos_created_at DEFAULT SYSUTCDATETIME(),
    CONSTRAINT FK_partidos_jornada FOREIGN KEY (jornada_id) REFERENCES dbo.jornadas(id) ON DELETE CASCADE
  );
END;

IF OBJECT_ID(N'dbo.pronosticos', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.pronosticos (
    id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
    user_id INT NOT NULL,
    partido_id INT NOT NULL,
    pick_1x2 NCHAR(1) NOT NULL,
    local_goles_pick INT NOT NULL,
    visita_goles_pick INT NOT NULL,
    puntos_obtenidos INT NOT NULL CONSTRAINT DF_pronosticos_puntos DEFAULT 0,
    created_at DATETIME2 NOT NULL CONSTRAINT DF_pronosticos_created_at DEFAULT SYSUTCDATETIME(),
    updated_at DATETIME2 NOT NULL CONSTRAINT DF_pronosticos_updated_at DEFAULT SYSUTCDATETIME(),
    CONSTRAINT FK_pronosticos_user FOREIGN KEY (user_id) REFERENCES dbo.users(id) ON DELETE CASCADE,
    CONSTRAINT FK_pronosticos_partido FOREIGN KEY (partido_id) REFERENCES dbo.partidos(id) ON DELETE CASCADE,
    CONSTRAINT UQ_pronosticos_user_partido UNIQUE (user_id, partido_id),
    CONSTRAINT CK_pronosticos_pick CHECK (pick_1x2 IN (N'1', N'X', N'2')),
    CONSTRAINT CK_pronosticos_local_nonneg CHECK (local_goles_pick >= 0),
    CONSTRAINT CK_pronosticos_visita_nonneg CHECK (visita_goles_pick >= 0)
  );
END;

IF OBJECT_ID(N'dbo.puntos_jornada', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.puntos_jornada (
    id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
    user_id INT NOT NULL,
    jornada_id INT NOT NULL,
    puntos_totales INT NOT NULL CONSTRAINT DF_puntos_jornada_total DEFAULT 0,
    updated_at DATETIME2 NOT NULL CONSTRAINT DF_puntos_jornada_updated_at DEFAULT SYSUTCDATETIME(),
    CONSTRAINT FK_puntos_jornada_user FOREIGN KEY (user_id) REFERENCES dbo.users(id) ON DELETE CASCADE,
    CONSTRAINT FK_puntos_jornada_jornada FOREIGN KEY (jornada_id) REFERENCES dbo.jornadas(id) ON DELETE CASCADE,
    CONSTRAINT UQ_puntos_jornada_user_jornada UNIQUE (user_id, jornada_id)
  );
END;
