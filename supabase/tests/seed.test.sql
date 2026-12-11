begin;

create extension if not exists pgtap with schema extensions;

select plan(2);

select is(
  (select count(*) from auth.users where email = 'profesional@example.test'),
  1::bigint,
  'El seed crea la usuaria sintética'
);

select results_eq(
  $$ select id from public.patients where id like 'sintetico-%' order by id $$,
  $$ values ('sintetico-01'::text), ('sintetico-02'), ('sintetico-03') $$,
  'El seed crea los tres pacientes sintéticos'
);

select * from finish();

rollback;
