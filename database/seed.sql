-- MedIntel seed data (demo only). Do not use in production.

INSERT INTO users (email, full_name, hashed_password, role)
VALUES
  ('doctor@medintel.demo', 'Dr. Jane Smith', '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/X4.GxQY4nR7QzKqOy', 'doctor'),
  ('patient@medintel.demo', 'Alex Patient', '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/X4.GxQY4nR7QzKqOy', 'patient')
ON CONFLICT (email) DO NOTHING;

-- Create patient/doctor profiles for existing users
INSERT INTO patients (user_id)
  SELECT id FROM users WHERE role = 'patient'
  ON CONFLICT (user_id) DO NOTHING;

INSERT INTO doctors (user_id, specialty)
  SELECT id, 'Internal Medicine' FROM users WHERE role = 'doctor'
  ON CONFLICT (user_id) DO NOTHING;

-- Demo password for both: Demo123!
-- (bcrypt hash above is for Demo123!)
