begin;

create extension if not exists pgtap with schema extensions;

select plan(3);

select is(
  (select count(*) from auth.users where email = 'profesional@example.test'),
  1::bigint,
  'El seed crea la usuaria sintética'
);

select results_eq(
  $$ select id from public.legacy_patients where id like 'sintetico-%' order by id $$,
  $$ values ('sintetico-01'::text), ('sintetico-02'), ('sintetico-03') $$,
  'El seed crea los tres pacientes sintéticos'
);

select results_eq(
  $$ select role from public.organization_members
     join public.organizations on organizations.id = organization_members.organization_id
     where organizations.name = 'Consultorio de prueba'
       and user_id = 'b6d789f5-8684-4e9c-971f-fce3f4a11a1b' $$,
  $$ values ('admin'::text) $$,
  'La profesional sintética administra la organización sintética'
);

select * from finish();

rollback;
