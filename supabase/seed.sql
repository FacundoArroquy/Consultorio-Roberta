-- Datos descartables del entorno local.
insert into auth.users (
  instance_id, id, aud, role, email, email_confirmed_at, raw_user_meta_data, raw_app_meta_data,
  confirmation_token, recovery_token, email_change, email_change_token_new,
  email_change_token_current, phone_change, phone_change_token, reauthentication_token,
  created_at, updated_at
)
values (
  '00000000-0000-0000-0000-000000000000',
  'b6d789f5-8684-4e9c-971f-fce3f4a11a1b',
  'authenticated',
  'authenticated',
  'profesional@example.test',
  now(),
  '{"full_name": "Profesional de prueba"}',
  '{"provider": "email", "providers": ["email"]}',
  '', '', '', '', '', '', '', '', now(), now()
)
on conflict (id) do nothing;

insert into auth.identities (provider_id, user_id, identity_data, provider, created_at, updated_at)
values (
  'b6d789f5-8684-4e9c-971f-fce3f4a11a1b',
  'b6d789f5-8684-4e9c-971f-fce3f4a11a1b',
  '{"sub":"b6d789f5-8684-4e9c-971f-fce3f4a11a1b","email":"profesional@example.test","email_verified":true}',
  'email', now(), now()
)
on conflict (provider_id, provider) do nothing;

insert into public.profiles (id, full_name, created_by)
values (
  'b6d789f5-8684-4e9c-971f-fce3f4a11a1b',
  'Profesional de prueba',
  'b6d789f5-8684-4e9c-971f-fce3f4a11a1b'
)
on conflict (id) do nothing;

insert into public.organizations (id, name, created_by)
values (
  '212a2983-fe35-47ff-8cdc-bb7b69200328',
  'Consultorio de prueba',
  'b6d789f5-8684-4e9c-971f-fce3f4a11a1b'
)
on conflict (id) do nothing;

insert into public.organization_members (organization_id, user_id, role, created_by)
values (
  '212a2983-fe35-47ff-8cdc-bb7b69200328',
  'b6d789f5-8684-4e9c-971f-fce3f4a11a1b',
  'admin',
  'b6d789f5-8684-4e9c-971f-fce3f4a11a1b'
)
on conflict (organization_id, user_id) do nothing;

insert into public.legacy_patients (id, name)
values
  ('sintetico-01', 'Paciente de prueba 01'),
  ('sintetico-02', 'Paciente de prueba 02'),
  ('sintetico-03', 'Paciente de prueba 03')
on conflict (id) do nothing;

-- Fichas administrativas locales sin datos reales. Los casos históricos permanecen en legacy.
insert into public.patients (
  id, organization_id, first_name, last_name, birth_date, responsible_professional_id, created_by
)
select
  synthetic.id, '212a2983-fe35-47ff-8cdc-bb7b69200328', synthetic.first_name, 'Sintético',
  synthetic.birth_date, 'b6d789f5-8684-4e9c-971f-fce3f4a11a1b', 'b6d789f5-8684-4e9c-971f-fce3f4a11a1b'
from (values
  ('e4fa956e-df74-4fbf-b1ec-4dad42d5b001'::uuid, 'Paciente Uno', date '1990-01-01'),
  ('e4fa956e-df74-4fbf-b1ec-4dad42d5b002'::uuid, 'Paciente Dos', date '2008-12-12'),
  ('e4fa956e-df74-4fbf-b1ec-4dad42d5b003'::uuid, 'Paciente Tres', date '1982-02-14')
) as synthetic(id, first_name, birth_date)
on conflict (id) do nothing;
