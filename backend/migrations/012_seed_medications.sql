-- ============================================================================
-- Migración 012: Catálogo base de medicamentos (Task 3.1)
-- Semilla mínima de medicamentos comunes (DCN). Idempotente.
-- Nota: mpps_registration_number queda NULL (completar con registro MPPS real).
-- ============================================================================

INSERT INTO medications (dcn, brand_name, concentration, pharmaceutical_form, mpps_registration_number, is_controlled, controlled_schedule, is_active)
VALUES
  ('Acetaminofén', 'Atamel', '500 mg', 'tableta', NULL, FALSE, NULL, TRUE),
  ('Acetaminofén', NULL, '120 mg/5 mL', 'jarabe', NULL, FALSE, NULL, TRUE),
  ('Ibuprofeno', 'Advil', '400 mg', 'cápsula', NULL, FALSE, NULL, TRUE),
  ('Amoxicilina', NULL, '500 mg', 'cápsula', NULL, FALSE, NULL, TRUE),
  ('Amoxicilina + Ácido clavulánico', 'Augmentin', '875/125 mg', 'tableta', NULL, FALSE, NULL, TRUE),
  ('Loratadina', NULL, '10 mg', 'tableta', NULL, FALSE, NULL, TRUE),
  ('Losartán', NULL, '50 mg', 'tableta', NULL, FALSE, NULL, TRUE),
  ('Metformina', NULL, '850 mg', 'tableta', NULL, FALSE, NULL, TRUE),
  ('Omeprazol', NULL, '20 mg', 'cápsula', NULL, FALSE, NULL, TRUE),
  ('Salbutamol', NULL, '100 mcg/dosis', 'inhalador', NULL, FALSE, NULL, TRUE),
  ('Diclofenac sódico', NULL, '50 mg', 'tableta', NULL, FALSE, NULL, TRUE),
  ('Hidratación oral (sales de rehidratación)', NULL, 'sobre', 'polvo', NULL, FALSE, NULL, TRUE),
  ('Alprazolam', NULL, '0.5 mg', 'tableta', NULL, TRUE, 'Psicotrópico', TRUE),
  ('Clonazepam', NULL, '2 mg', 'tableta', NULL, TRUE, 'Psicotrópico', TRUE)
ON CONFLICT DO NOTHING;
