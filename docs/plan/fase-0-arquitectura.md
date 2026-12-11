# Fase 0 — Arquitectura y diseño (sin código de producto)

El PDF exige entregar estos documentos antes de implementar. Salida: carpeta `docs/` revisada por el dueño y validada con Roberta.

## T0.1 — Inventario del prototipo actual
- Recorrer `consultorio.html`, `ficha.html`, `evolucion.html`, `carnet.html`, `calendario.html`, `antropometria.html`, `estudios.html`, `planes.html`, `intercambios.html`, `menus.html`, `recetas.html`, `biblioteca.html`, `Template.html`, `Base Planes de alimentaacion.html` y `assets/app.js`.
- Listar cada campo existente, su clave en `localStorage` y en Supabase (`patients.ficha` jsonb, `consultations.data`, `evolution_rows.data`, `events`).
- **Salida:** `docs/inventario-prototipo.md` (campo → origen → destino en el nuevo modelo).

## T0.2 — ERD y diccionario de datos
- Modelar todas las entidades del PDF §16: acceso (`organizations`, `profiles`, `organization_members`, `patients`, `patient_assignments`), clínicas (`clinical_histories`, `patient_conditions`, `family_histories`, `medications`, `supplements`, `dietary_assessments`, `consultations`, `body_measurements`, `bioimpedance_assessments`, `anthropometry_*`, `calculation_methods`, `clinical_goals`, `laboratory_*`) y operativas (`nutrition_plans`, `nutrition_plan_versions`, `appointments`, `documents`, `meal_templates`, `weekly_menus`, `recipes`, `library_resources`, `audit_logs`).
- Cardinalidades, FKs, `organization_id`/`patient_id`, `created_at/by`, `updated_at/by`, `archived_at`, fecha clínica separada de fecha de carga, índices.
- **Salida:** `docs/erd.md` (Mermaid) + `docs/diccionario-datos.md` (tabla, columna, tipo, unidad, obligatorio, INGRESO/SISTEMA).

## T0.3 — Matriz de permisos y RLS
- Roles: propietario/admin, nutricionista, administrativo (sin acceso clínico por defecto).
- Matriz rol × tabla × acción (select/insert/update/archive) y regla de asignación de paciente.
- **Salida:** `docs/permisos.md`.

## T0.4 — Inventario de pantallas y matriz vista/campos/cálculos
- Rutas: `/inicio`, `/pacientes`, `/calendario`, `/pacientes/:id/{ficha,consultas,evolucion,carnet,antropometria,estudios,planes,documentos}`, `/planes-base`, `/menus`, `/recetas`, `/biblioteca`, `/configuracion`.
- Por pantalla: campos INGRESO, valores SISTEMA, elementos VISTA, acciones, estados vacíos.
- **Salida:** `docs/pantallas.md`.

## T0.5 — Catálogo de fórmulas
- Fórmulas básicas aprobadas (§10): IMC, ICC, Δ, Δ%, masa grasa / libre de grasa / muscular Omron, Σ6, Σ8, perímetro corregido, g/kg, % energético, reglas de precisión y redondeo.
- Fórmulas pendientes (§11) marcadas como **bloqueadas**: Poortmans, masa adiposa 2, Lee, multicompartimental, pediatría, HOMA-IR, no HDL, cintura/talla.
- **Salida:** `docs/formulas.md` con id, versión, variables, unidades, estado y caso de prueba.

## T0.6 — Plan de pruebas
- Caso sintético del PDF (80 kg / 180 cm / cintura 80 / cadera 100 → IMC 24,7; ICC 0,80; Σ6 = 90; Σ8 = 113; Δ −5 kg / −5,88 %).
- Casos de error: talla 0, negativos, faltantes, unidad incompatible, referencia 0, método no aprobado, edad fuera de rango, 30 %→27 % = −3 pp.
- Pruebas integrales y de acceso cruzado (§17).
- **Salida:** `docs/plan-pruebas.md`.

## T0.7 — Sistema de diseño
- Tokens NutriFree: verde `#89B8AD`, terracota `#8E4B28`, verde oscuro `#183B33`, crema `#F7F4E9`, lima `#DCE97E`, blanco, negro `#111113`; tipografía Glacial Indifference; logo original (no reconstruir).
- Componentes base: sidebar, header de paciente, tarjetas, tablas, formularios, estados vacíos, toasts, aviso de cambios sin guardar.
- **Salida:** `docs/diseno.md` (+ opcional prototipo en Figma).

**Criterio de cierre de la fase:** dueño y Roberta aprueban ERD, permisos y catálogo de fórmulas.
