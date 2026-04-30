-- MedIntel – PostgreSQL schema (pgvector-enabled)
-- Scoped demo: adult respiratory / flu-like primary-care triage (decision support only).
-- For educational use. Not a medical device.

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS vector;

-- =============================================================================
-- USERS & ROLES
-- =============================================================================

CREATE TABLE IF NOT EXISTS users (
    id              SERIAL PRIMARY KEY,
    email           VARCHAR(255) NOT NULL UNIQUE,
    full_name       VARCHAR(255) NOT NULL,
    hashed_password VARCHAR(255) NOT NULL,
    role            VARCHAR(32)  NOT NULL CHECK (role IN ('doctor', 'patient')),
    is_active       BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_users_email ON users (email);
CREATE INDEX IF NOT EXISTS idx_users_role ON users (role);

-- =============================================================================
-- PATIENT & DOCTOR PROFILES (extend users; doctor/patient-specific data)
-- =============================================================================

CREATE TABLE IF NOT EXISTS patients (
    id                SERIAL PRIMARY KEY,
    user_id            INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    date_of_birth      DATE,
    height_cm          NUMERIC(5,2),
    weight_kg          NUMERIC(5,2),
    chronic_conditions JSONB   DEFAULT '[]',
    allergies          JSONB   DEFAULT '[]',
    created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_patients_user_id ON patients (user_id);

CREATE TABLE IF NOT EXISTS doctors (
    id           SERIAL PRIMARY KEY,
    user_id      INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    specialty    VARCHAR(128),
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_doctors_user_id ON doctors (user_id);

-- =============================================================================
-- CASES (clinical case with structured symptoms, canonical text, embedding, status)
-- =============================================================================

CREATE TABLE IF NOT EXISTS cases (
    id                 SERIAL PRIMARY KEY,
    patient_id         INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    assigned_doctor_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    reviewed_by_id     INTEGER REFERENCES users(id) ON DELETE SET NULL,

    chief_complaint    TEXT,
    symptom_keywords   JSONB      NOT NULL DEFAULT '[]',
    symptom_free_text  TEXT,
    severity           INTEGER    NOT NULL CHECK (severity BETWEEN 1 AND 10),
    duration_days     INTEGER,
    progression        TEXT,
    lifestyle_factors  JSONB      DEFAULT '[]',
    existing_conditions_mentioned JSONB DEFAULT '[]',
    timeline_events    JSONB,
    has_attachments    BOOLEAN    NOT NULL DEFAULT FALSE,

    age_range          VARCHAR(32),
    sex                VARCHAR(16),

    canonical_text     TEXT,
    embedding          vector(384),

    status             VARCHAR(32) NOT NULL DEFAULT 'open'
        CHECK (status IN ('open', 'reviewed', 'closed')),
    urgency            VARCHAR(32)
        CHECK (urgency IN ('LOW', 'MEDIUM', 'HIGH', 'EMERGENCY')),
    rule_based_flags   JSONB,
    ml_urgency_score   DOUBLE PRECISION,
    hypotheses         JSONB,
    risk_factors       JSONB,
    next_steps         JSONB,
    ai_confidence      DOUBLE PRECISION,
    explainability     JSONB,

    final_assessment   TEXT,
    follow_up_plan     TEXT,
    closed_at          TIMESTAMPTZ,

    created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cases_patient_id ON cases (patient_id);
CREATE INDEX IF NOT EXISTS idx_cases_assigned_doctor_id ON cases (assigned_doctor_id);
CREATE INDEX IF NOT EXISTS idx_cases_status ON cases (status);
CREATE INDEX IF NOT EXISTS idx_cases_urgency ON cases (urgency);
CREATE INDEX IF NOT EXISTS idx_cases_created_at ON cases (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_cases_embedding_cosine
    ON cases USING ivfflat (embedding vector_cosine_ops)
    WITH (lists = 100);

-- =============================================================================
-- PRESCRIPTIONS (when doctor closes a case)
-- =============================================================================

CREATE TABLE IF NOT EXISTS prescriptions (
    id          SERIAL PRIMARY KEY,
    case_id     INTEGER NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
    doctor_id   INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name        VARCHAR(255) NOT NULL,
    dosage      VARCHAR(128),
    duration    VARCHAR(128),
    notes       TEXT,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_prescriptions_case_id ON prescriptions (case_id);

-- =============================================================================
-- DOCTOR NOTES (progress notes on a case)
-- =============================================================================

CREATE TABLE IF NOT EXISTS doctor_notes (
    id         SERIAL PRIMARY KEY,
    case_id    INTEGER NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
    doctor_id  INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    note_text  TEXT    NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_doctor_notes_case_id ON doctor_notes (case_id);

-- =============================================================================
-- APPOINTMENTS
-- =============================================================================

CREATE TABLE IF NOT EXISTS appointments (
    id            SERIAL PRIMARY KEY,
    patient_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    doctor_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    case_id       INTEGER REFERENCES cases(id) ON DELETE SET NULL,
    requested_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    scheduled_at  TIMESTAMPTZ,
    status        VARCHAR(32) NOT NULL DEFAULT 'requested'
        CHECK (status IN ('requested', 'approved', 'rescheduled', 'completed', 'cancelled')),
    reason       TEXT,
    visit_notes   TEXT,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_appointments_patient_id ON appointments (patient_id);
CREATE INDEX IF NOT EXISTS idx_appointments_doctor_id ON appointments (doctor_id);
CREATE INDEX IF NOT EXISTS idx_appointments_status ON appointments (status);

-- =============================================================================
-- AUDIT LOGS
-- =============================================================================

CREATE TABLE IF NOT EXISTS audit_logs (
    id         SERIAL PRIMARY KEY,
    user_id    INTEGER REFERENCES users(id) ON DELETE SET NULL,
    action     VARCHAR(128) NOT NULL,
    entity     VARCHAR(64)  NOT NULL,
    entity_id  INTEGER,
    metadata   JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_user_id ON audit_logs (user_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs (created_at DESC);
