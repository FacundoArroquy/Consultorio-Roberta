-- Datos descartables del entorno local.
insert into auth.users (id, aud, role, email, email_confirmed_at, raw_user_meta_data)
values (
  'b6d789f5-8684-4e9c-971f-fce3f4a11a1b',
  'authenticated',
  'authenticated',
  'profesional@example.test',
  now(),
  '{"full_name": "Profesional de prueba"}'
)
on conflict (id) do nothing;

insert into public.patients (id, name)
values
  ('sintetico-01', 'Paciente de prueba 01'),
  ('sintetico-02', 'Paciente de prueba 02'),
  ('sintetico-03', 'Paciente de prueba 03')
on conflict (id) do nothing;
