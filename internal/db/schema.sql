-- Schema de base de datos de Ghamusinos.
-- Este fichero es usado exclusivamente por SQLC para generar código tipado.
-- Las migraciones reales se gestionan con Goose en internal/db/migrations/.

CREATE TABLE users (
    id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    clerk_user_id   TEXT        NOT NULL UNIQUE,
    email           TEXT        NOT NULL,
    display_name    TEXT,
    invite_status   TEXT        NOT NULL DEFAULT 'pending'
                                CHECK (invite_status IN ('pending', 'active', 'blocked')),
    -- Preferencias iniciales del usuario (fase 1.1). Métricas fisiológicas
    -- opcionales (consumidas desde la fase 1.4); ai_enabled gobierna la IA.
    --
    -- Phase 1.5 (issue #17, T2): ai_enabled is the explicit consent to
    -- send aggregate training metrics to the external AI provider. The
    -- default is false and migration 00014 resets the inherited true
    -- values: a stored TRUE cannot prove that the user ever accepted
    -- the transfer notice. Only an explicit PATCH with ai_enabled=true
    -- grants the consent again.
    hr_max          SMALLINT    CONSTRAINT users_hr_max_valido CHECK (hr_max IS NULL OR (hr_max > 0 AND hr_max <= 260)),
    lthr            SMALLINT    CONSTRAINT users_lthr_valido   CHECK (lthr   IS NULL OR (lthr   > 0 AND lthr   <= 260)),
    ftp             SMALLINT    CONSTRAINT users_ftp_valido    CHECK (ftp    IS NULL OR (ftp    > 0 AND ftp    <= 2000)),
    level           TEXT        CONSTRAINT users_level_valido  CHECK (level  IS NULL OR level IN ('beginner', 'intermediate', 'advanced')),
    -- Fase 1.4 (issue #16, G1): umbral de ritmo running para TSSRunning.
    -- NULL = no configurado; 120..1800 = 2 min/km..30 min/km.
    running_threshold_sec_per_km SMALLINT NULL CONSTRAINT users_running_threshold_chk CHECK (running_threshold_sec_per_km IS NULL OR (running_threshold_sec_per_km BETWEEN 120 AND 1800)),
    timezone        TEXT        NOT NULL DEFAULT 'UTC'
                                CONSTRAINT users_timezone_valido CHECK (timezone <> ''),
    ai_enabled      BOOLEAN     NOT NULL DEFAULT false,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX idx_users_email ON users (email);

CREATE TABLE invites (
    id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    email       TEXT        NOT NULL,
    token_hash  TEXT        NOT NULL UNIQUE,
    status      TEXT        NOT NULL DEFAULT 'pending'
                            CHECK (status IN ('pending', 'accepted', 'revoked', 'expired')),
    expires_at  TIMESTAMPTZ,
    accepted_at TIMESTAMPTZ,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX idx_invites_email_pending ON invites (email) WHERE status = 'pending';

-- Fase 1.2 — Ingesta Strava (issue #14).
-- strava_tokens: un único set de credenciales OAuth por usuario, cifrado.
CREATE TABLE strava_tokens (
    user_id          UUID        PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    access_cipher    TEXT        NOT NULL,
    refresh_cipher   TEXT        NOT NULL,
    expires_at       TIMESTAMPTZ NOT NULL,
    athlete_id       BIGINT      NOT NULL,
    scopes           TEXT        NOT NULL DEFAULT '',
    created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_strava_tokens_expires_at ON strava_tokens (expires_at);

-- Modelo canónico de actividad. La UNIQUE (user, source, external_id) es
-- la base de la deduplicación.
CREATE TABLE activities (
    id                  UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id             UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    external_source     TEXT        NOT NULL DEFAULT 'strava'
                                    CHECK (external_source IN ('strava')),
    external_id         BIGINT      NOT NULL,
    name                TEXT        NOT NULL,
    sport_type          TEXT        NOT NULL,
    started_at          TIMESTAMPTZ NOT NULL,
    elapsed_seconds     INTEGER     NOT NULL CONSTRAINT activities_elapsed_no_negativo CHECK (elapsed_seconds >= 0),
    moving_seconds      INTEGER     NOT NULL CONSTRAINT activities_moving_no_negativo CHECK (moving_seconds >= 0),
    distance_meters     NUMERIC(12,2) CONSTRAINT activities_distance_no_negativo CHECK (distance_meters IS NULL OR distance_meters >= 0),
    elevation_gain_m    NUMERIC(8,2)  CONSTRAINT activities_elevation_no_negativo CHECK (elevation_gain_m IS NULL OR elevation_gain_m >= 0),
    avg_hr              SMALLINT    CONSTRAINT activities_avg_hr_valido CHECK (avg_hr IS NULL OR (avg_hr > 0 AND avg_hr <= 260)),
    max_hr              SMALLINT    CONSTRAINT activities_max_hr_valido CHECK (max_hr IS NULL OR (max_hr > 0 AND max_hr <= 260)),
    avg_power           SMALLINT    CONSTRAINT activities_avg_power_valido CHECK (avg_power IS NULL OR (avg_power > 0 AND avg_power <= 2000)),
    raw_payload         JSONB       NOT NULL DEFAULT '{}'::jsonb,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (user_id, external_source, external_id)
);

CREATE INDEX idx_activities_user_started ON activities (user_id, started_at DESC);

-- Streams por (actividad, tipo) en JSONB.
CREATE TABLE activity_streams (
    activity_id     UUID        NOT NULL REFERENCES activities(id) ON DELETE CASCADE,
    stream_type     TEXT        NOT NULL,
    data            JSONB       NOT NULL,
    PRIMARY KEY (activity_id, stream_type)
);

-- Inbox idempotente de webhooks Strava (AUD-03, issue #165).
-- Migrations 00008 and 00009 align the inbox with the real Strava payload:
--   (object_type, object_id, aspect_type, owner_id, event_time,
--    subscription_id[, updates]).
-- Strava does not send external_id. Events are deduplicated by the natural
-- (object_id, aspect_type, event_time) key.
--   - owner_id: athlete_id de Strava; el handler resuelve user_id
--     vía strava_tokens.athlete_id.
--   - subscription_id: identifica la suscripción activa; útil para
--     rotación de tokens/suscripciones.
CREATE TABLE activity_events (
    id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         UUID        REFERENCES users(id) ON DELETE SET NULL,
    object_type     TEXT        NOT NULL,
    aspect_type     TEXT        NOT NULL,
    object_id       BIGINT      NOT NULL,
    owner_id        BIGINT,
    subscription_id BIGINT,
    event_time      TIMESTAMPTZ NOT NULL,
    received_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    processed_at    TIMESTAMPTZ,
    raw_payload     JSONB       NOT NULL DEFAULT '{}'::jsonb,
    UNIQUE (object_id, aspect_type, event_time)
);

CREATE INDEX idx_activity_events_pending ON activity_events (received_at) WHERE processed_at IS NULL;
CREATE INDEX idx_activity_events_owner_id ON activity_events (owner_id) WHERE owner_id IS NOT NULL;

-- Sesión de sincronización con progreso.
CREATE TABLE sync_sessions (
    id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    status          TEXT        NOT NULL DEFAULT 'pending'
                                CHECK (status IN ('pending', 'running', 'completed', 'failed', 'cancelled')),
    window_days     INTEGER     NOT NULL CONSTRAINT sync_sessions_window_valido CHECK (window_days > 0 AND window_days <= 365),
    total_activities INTEGER    NOT NULL DEFAULT 0,
    imported        INTEGER     NOT NULL DEFAULT 0,
    skipped         INTEGER     NOT NULL DEFAULT 0,
    error           TEXT,
    started_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    finished_at     TIMESTAMPTZ
);

CREATE INDEX idx_sync_sessions_user_started ON sync_sessions (user_id, started_at DESC);

-- Zonas de entrenamiento de frecuencia cardíaca (HR zones).
-- Calculadas a partir de streams HR usando el método Friel/Coggan con
-- los umbrales efectivos en el código: 60/70/80/90% del hrMax del usuario
-- (Z1 <60%, Z2 [60%,70%), Z3 [70%,80%), Z4 [80%,90%), Z5 >=90%).
-- El comentario original decía 50/60/70/80/90; AUD-05 (issue #166) corrige
-- el comentario para que el contrato documente lo que el código hace.
CREATE TABLE hr_zones (
    activity_id     UUID        PRIMARY KEY REFERENCES activities(id) ON DELETE CASCADE,
    z1_seconds      INTEGER     NOT NULL DEFAULT 0 CHECK (z1_seconds >= 0),
    z2_seconds      INTEGER     NOT NULL DEFAULT 0 CHECK (z2_seconds >= 0),
    z3_seconds      INTEGER     NOT NULL DEFAULT 0 CHECK (z3_seconds >= 0),
    z4_seconds      INTEGER     NOT NULL DEFAULT 0 CHECK (z4_seconds >= 0),
    z5_seconds      INTEGER     NOT NULL DEFAULT 0 CHECK (z5_seconds >= 0),
    computed_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Fase 1.3 — Laboratorio GPX. Mirrors migration 00006 (base) and
-- migration 00010 (issue #171, A8) for sqlc generation.
CREATE TABLE gpx_tracks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    file_hash TEXT NOT NULL,
    file_size_bytes BIGINT NOT NULL,
    coordinates JSONB NOT NULL,
    distance_m NUMERIC NOT NULL,
    moving_time_s INTEGER NOT NULL,
    -- d_plus_m / d_minus_m admiten NULL: cuando la cobertura de
    -- elevación es insuficiente no publicamos un número (un cero
    -- sería una mentira sobre los datos del usuario).
    d_plus_m NUMERIC,
    d_minus_m NUMERIC,
    elevation_coverage NUMERIC,
    max_elevation_m NUMERIC,
    min_elevation_m NUMERIC,
    avg_slope_pct NUMERIC,
    max_slope_pct NUMERIC,
    effort_index NUMERIC,
    itra_points NUMERIC,
    leg_breaker_index NUMERIC,
    estimated_vam NUMERIC,
    difficulty_score INTEGER NOT NULL CHECK (difficulty_score BETWEEN 0 AND 100),
    difficulty_label TEXT NOT NULL CHECK (difficulty_label IN ('beginner','intermediate','advanced','pro')),
    runnability_pct NUMERIC,
    king_climb JSONB,
    track_type TEXT NOT NULL CHECK (track_type IN ('circular','point-to-point')),
    direction TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    analyzed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (user_id, file_hash)
);

CREATE TABLE gpx_climbs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    track_id UUID NOT NULL REFERENCES gpx_tracks(id) ON DELETE CASCADE,
    is_king_climb BOOLEAN NOT NULL DEFAULT false,
    start_idx INTEGER NOT NULL,
    end_idx INTEGER NOT NULL,
    gain_m NUMERIC NOT NULL,
    distance_m NUMERIC NOT NULL,
    avg_slope_pct NUMERIC NOT NULL
);

CREATE TABLE gpx_risk_zones (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    track_id UUID NOT NULL REFERENCES gpx_tracks(id) ON DELETE CASCADE,
    start_idx INTEGER NOT NULL,
    end_idx INTEGER NOT NULL,
    risk_type TEXT NOT NULL CHECK (risk_type IN ('steep','technical','exposure')),
    severity TEXT NOT NULL CHECK (severity IN ('medium','high'))
);

CREATE INDEX idx_gpx_tracks_user_created ON gpx_tracks (user_id, created_at DESC);
CREATE INDEX idx_gpx_tracks_difficulty ON gpx_tracks (user_id, difficulty_score DESC);
CREATE INDEX idx_gpx_climbs_track ON gpx_climbs (track_id);
CREATE INDEX idx_gpx_risk_zones_track ON gpx_risk_zones (track_id);

CREATE TABLE gpx_muros (
    track_id UUID NOT NULL REFERENCES gpx_tracks(id) ON DELETE CASCADE,
    start_idx INTEGER NOT NULL,
    end_idx INTEGER NOT NULL,
    gain_m NUMERIC NOT NULL,
    distance_m NUMERIC NOT NULL,
    avg_slope_pct NUMERIC NOT NULL
);

CREATE TABLE gpx_recovery_zones (
    track_id UUID NOT NULL REFERENCES gpx_tracks(id) ON DELETE CASCADE,
    start_idx INTEGER NOT NULL,
    end_idx INTEGER NOT NULL,
    distance_m NUMERIC NOT NULL
);

CREATE TABLE gpx_km_vertical (
    track_id UUID NOT NULL UNIQUE REFERENCES gpx_tracks(id) ON DELETE CASCADE,
    start_idx INTEGER NOT NULL,
    end_idx INTEGER NOT NULL,
    gain_m NUMERIC NOT NULL,
    distance_m NUMERIC NOT NULL
);

CREATE INDEX idx_gpx_muros_track ON gpx_muros (track_id);
CREATE INDEX idx_gpx_recovery_zones_track ON gpx_recovery_zones (track_id);
CREATE INDEX idx_gpx_km_vertical_track ON gpx_km_vertical (track_id);

-- Fase 1.4 (issue #16) — Persistencia diaria de training load por usuario.
-- El TSS agregado es la materia prima que se lleva a internal/metrics para
-- calcular CTL/ATL/TSB con la EMA de PR1.
CREATE TABLE training_load_daily (
    user_id            UUID         NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    day                DATE         NOT NULL,
    tss                DOUBLE PRECISION NOT NULL DEFAULT 0,
    activity_count     INTEGER      NOT NULL DEFAULT 0,
    distance_m         DOUBLE PRECISION NOT NULL DEFAULT 0,
    elevation_gain_m   DOUBLE PRECISION NOT NULL DEFAULT 0,
    computed_at        TIMESTAMPTZ  NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, day)
);

CREATE INDEX training_load_daily_user_day_desc_idx
    ON training_load_daily (user_id, day DESC);

-- Metadata del último recálculo por usuario. La idea es que /healthz
-- extendido (PR3) lea `last_recalc_at` y `training_load_rows` directamente
-- sin improvisar; el job RecalcTrainingLoad mantiene esta fila.
CREATE TABLE dashboard_metadata (
    user_id              UUID         PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    last_recalc_at       TIMESTAMPTZ,
    last_recalc_status   TEXT,
    last_recalc_error    TEXT,
    training_load_rows   INTEGER      NOT NULL DEFAULT 0,
    updated_at           TIMESTAMPTZ  NOT NULL DEFAULT now()
);

-- Fase 1.5 (issue #17, T4) — Persistencia de los análisis de IA.
-- Mirrors migration 00015_ai_analysis.sql (base) for sqlc generation.
--
-- Una fila por usuario y objetivo de análisis. UNIQUE (user_id, kind,
-- scope) hace que una petición repetida actualice la misma fila en vez
-- de duplicarla.
--
-- Privacidad: `payload` guarda el payload agregado que se envió al
-- proveedor; internal/ai garantiza que sólo lleva métricas numéricas
-- agregadas (sin identidad, sin nombre, sin GPS, sin streams crudos).
-- `output` guarda la respuesta validada, que es interpretativa.
-- `error_code`/`error_message` son seguros por construcción (token en
-- minúsculas y frase corta de la aplicación): ni el cuerpo del proveedor
-- ni una credencial pueden caber ahí.
CREATE TABLE ai_analysis (
    id             UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id        UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    kind           TEXT        NOT NULL CONSTRAINT ai_analysis_kind_valido
                               CHECK (kind IN ('activity', 'weekly', 'load')),
    scope          TEXT        NOT NULL CONSTRAINT ai_analysis_scope_valido
                               CHECK (scope <> '' AND length(scope) <= 128),
    status         TEXT        NOT NULL DEFAULT 'pending'
                               CONSTRAINT ai_analysis_status_valido
                               CHECK (status IN ('pending', 'completed', 'failed')),
    provider       TEXT        CONSTRAINT ai_analysis_provider_valido
                               CHECK (provider IS NULL OR provider ~ '^[a-z0-9_-]{1,64}$'),
    model          TEXT        CONSTRAINT ai_analysis_model_valido
                               CHECK (model IS NULL OR (model <> '' AND length(model) <= 128)),
    payload        JSONB       NOT NULL DEFAULT '{}'::jsonb,
    output         JSONB,
    error_code     TEXT        CONSTRAINT ai_analysis_error_code_valido
                               CHECK (error_code IS NULL OR error_code ~ '^[a-z0-9_]{1,64}$'),
    error_message  TEXT        CONSTRAINT ai_analysis_error_message_valido
                               CHECK (error_message IS NULL OR length(error_message) <= 500),
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (user_id, kind, scope)
);

CREATE INDEX idx_ai_analysis_user_created ON ai_analysis (user_id, created_at DESC);

-- Fase 2.1 (issue #298) -- sesiones de entrenamiento planificadas.
-- Mirrors migration 00016_planned_sessions.sql for sqlc generation, plus
-- 00017_planned_sessions_status_activity.sql (estado + vinculacion de
-- actividad).
--
-- `scheduled_on` es un DATE (día civil, sin hora ni offset): el día se
-- resuelve en la zona horaria del usuario antes de escribir, así que el
-- valor guardado no depende de la zona horaria de quien lo lea después.
--
-- Los CHECK son la última línea de defensa: la validación de dominio en
-- internal/workouts da el mensaje útil, pero la base rechaza el dato
-- inválido aunque alguien escriba saltándose esa capa.
CREATE TABLE planned_sessions (
    id                      UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id                 UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    scheduled_on            DATE        NOT NULL,
    title                   TEXT        NOT NULL CONSTRAINT planned_sessions_title_valido
                                      CHECK (title <> '' AND length(title) <= 200),
    notes                   TEXT        CONSTRAINT planned_sessions_notes_valido
                                      CHECK (notes IS NULL OR length(notes) <= 2000),
    workout_type            TEXT        NOT NULL CONSTRAINT planned_sessions_workout_type_valido
                                      CHECK (workout_type IN ('rodaje', 'tirada_larga', 'series', 'cuestas',
                                                             'tempo', 'fartlek', 'fuerza', 'recuperacion', 'otro')),
    target_duration_sec     INTEGER     CONSTRAINT planned_sessions_target_duration_no_negativo
                                      CHECK (target_duration_sec IS NULL OR target_duration_sec >= 0),
    target_distance_m       INTEGER     CONSTRAINT planned_sessions_target_distance_no_negativo
                                      CHECK (target_distance_m IS NULL OR target_distance_m >= 0),
    target_elevation_gain_m INTEGER     CONSTRAINT planned_sessions_target_elevation_no_negativo
                                      CHECK (target_elevation_gain_m IS NULL OR target_elevation_gain_m >= 0),
    target_intensity        TEXT        CONSTRAINT planned_sessions_target_intensity_valido
                                      CHECK (target_intensity IS NULL OR target_intensity IN ('z1', 'z2', 'z3', 'z4', 'z5')),
    status                  TEXT        NOT NULL DEFAULT 'planned' CONSTRAINT planned_sessions_status_valido
                                      CHECK (status IN ('planned', 'completed', 'skipped', 'modified')),
    activity_id             UUID        CONSTRAINT planned_sessions_activity_unica UNIQUE
                                      REFERENCES activities(id) ON DELETE SET NULL,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_planned_sessions_user_scheduled ON planned_sessions (user_id, scheduled_on);

CREATE TABLE races (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 200),
    race_date DATE NOT NULL,
    distance_m INTEGER NOT NULL CHECK (distance_m > 0),
    elevation_gain_m INTEGER NOT NULL CHECK (elevation_gain_m >= 0),
    priority TEXT NOT NULL CHECK (priority IN ('A', 'B', 'C')),
    notes TEXT NOT NULL DEFAULT '' CHECK (length(notes) <= 2000),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_races_user_date_id ON races (user_id, race_date, id);

CREATE TABLE race_tracks (
    race_id UUID NOT NULL REFERENCES races(id) ON DELETE CASCADE,
    gpx_track_id UUID NOT NULL REFERENCES gpx_tracks(id) ON DELETE CASCADE,
    PRIMARY KEY (race_id, gpx_track_id)
);

CREATE INDEX idx_race_tracks_gpx_track_id ON race_tracks (gpx_track_id);

ALTER TABLE planned_sessions ADD COLUMN race_id UUID
    CONSTRAINT planned_sessions_race_fk REFERENCES races(id) ON DELETE SET NULL;
CREATE INDEX idx_planned_sessions_race_id ON planned_sessions (race_id);

CREATE TABLE training_blocks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 200),
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    race_id UUID REFERENCES races(id) ON DELETE SET NULL,
    notes TEXT NOT NULL DEFAULT '' CHECK (length(notes) <= 2000),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT training_blocks_date_range CHECK (end_date >= start_date)
);

CREATE INDEX idx_training_blocks_user_start ON training_blocks (user_id, start_date, end_date);

CREATE TABLE report_snapshots (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    kind TEXT NOT NULL CHECK (kind IN ('week', 'month', 'block')),
    period_start DATE NOT NULL,
    period_end DATE NOT NULL,
    block_id UUID REFERENCES training_blocks(id) ON DELETE CASCADE,
    payload JSONB NOT NULL,
    generated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT report_snapshots_period_range CHECK (period_end >= period_start),
    CONSTRAINT report_snapshots_block_id_matches_kind CHECK ((kind = 'block') = (block_id IS NOT NULL)),
    CONSTRAINT report_snapshots_user_kind_start UNIQUE (user_id, kind, period_start)
);

CREATE INDEX idx_report_snapshots_user_kind_start ON report_snapshots (user_id, kind, period_start DESC);

-- Tokens personales para clientes MCP (ADR 0005, issue #372).
CREATE TABLE personal_access_tokens (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 100),
    token_prefix TEXT NOT NULL,
    token_hash BYTEA NOT NULL UNIQUE,
    scope TEXT NOT NULL CHECK (scope IN ('read', 'write')),
    expires_at TIMESTAMPTZ,
    last_used_at TIMESTAMPTZ,
    revoked_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_personal_access_tokens_user ON personal_access_tokens (user_id, created_at DESC);
