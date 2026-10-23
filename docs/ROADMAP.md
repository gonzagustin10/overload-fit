# Roadmap

Cada iteración termina con algo usable en el dispositivo. El sync se sumó al final a propósito:
la app funciona 100% offline y la nube es un respaldo.

✅ hecho · 🟡 parcial · ⬜ pendiente

## Iteración 0 — Setup ✅
- ✅ Expo SDK 57 + TypeScript estricto + Expo Router (`src/app`).
- ✅ ESLint (config de Expo), Jest (`jest-expo`) y `npm run check` (typecheck + lint + tests + expo-doctor).
- ✅ `expo-sqlite`, `zustand`, `expo-crypto` (UUID), `@supabase/supabase-js`, NetInfo.
- ⬜ Prettier (hoy el formato se mantiene a mano).

## Iteración 1 — Capa de datos local ✅
- ✅ `mappers.ts` + `ExerciseRepository`, `RoutineRepository`, `WorkoutRepository`.
- ✅ Toda escritura setea `updated_at` y `sync_status = 'pending'`; los borrados son soft.
- ✅ Tests de repositorios contra SQLite en memoria.

## Iteración 2 — Catálogo de ejercicios 🟡
- ✅ Catálogo base (74 ejercicios, con guía de técnica cada uno) con filtro por grupo muscular y búsqueda sin tildes.
- ⬜ Pantalla para crear ejercicios propios (el repositorio ya lo soporta).

## Iteración 3 — Constructor de rutinas (Splits) ✅
- ✅ Asistente en dos pasos: estructura (Torso/Pierna, PPL, Full Body, personalizado) y ejercicios por día.
- ✅ Series, rango de reps y descanso por ejercicio; reordenar ejercicios (subir/bajar) y días (mantener presionado y arrastrar), y quitar.
- ✅ Editar, eliminar y marcar una rutina como activa.
- ⬜ Reordenar con drag & drop.

## Iteración 4 — Sesión activa + sobrecarga progresiva ✅
- ✅ Entrenar sugiere el próximo día del split activo.
- ✅ Doble progresión serie por serie (admite pesos distintos por serie), incremento por equipamiento y salto doble cuando sobra margen.
- ✅ Series precargadas, autoguardado, series extra y de calentamiento.
- ✅ Temporizador de descanso con notificación en segundo plano.
- ✅ Recuperar una sesión sin terminar.
- ✅ Mover ejercicios y reemplazarlos por alternativas (máquina ocupada) solo en la sesión.
- ✅ La progresión tiene en cuenta si la última vez el ejercicio se hizo antes o después de lo habitual.
- ⬜ Agregar ejercicios "al vuelo" durante la sesión.
- ✅ Tipos de serie (normal, calentamiento, descendente, al fallo); las descendentes no cuentan para la progresión.
- ✅ Superseries: se arman en la rutina y en la sesión no hay descanso hasta el último del grupo.
- ✅ RPE opcional por serie (se activa en Ajustes).
- ✅ Vista previa del día: duración estimada, distribución muscular y calentamiento automático opcional.
- ✅ Planes predefinidos (9, desde principiante hasta hipertrofia de 5 días, en gimnasio, casa con mancuernas y sin equipamiento),
  adaptados al equipamiento y las lesiones del perfil (`src/data/planTemplates.ts`, `src/utils/planBuilder.ts`).
- ✅ Reemplazos según el equipamiento disponible y avisos por lesión (`src/data/trainingConstraints.ts`).
- ✅ Peso inicial estimado para ejercicios nuevos (coeficientes propios por ejercicio, sexo y experiencia; `src/data/startingLoadCoefficients.ts`).

## Iteración 5 — Cuenta + sincronización con Supabase ✅
- ✅ Migraciones `0001`–`0003` y catálogo aplicados en Supabase (RLS por usuario).
- ✅ Registro e inicio de sesión con email y contraseña; link de confirmación que abre la app;
  reenvío del email con espera de 60 s; aviso de sesión vencida.
- ✅ Migración de los datos del perfil local a la cuenta.
- ✅ `SyncService`: push de pendientes en orden de dependencias y pull incremental por `updated_at`
  (last-write-wins; no pisa cambios locales pendientes).
- ✅ Disparadores: abrir la app, reconexión, volver a primer plano, login. Indicador en la UI.
- ⬜ Login con Google / Apple.

## Iteración 6 — Historial y progreso 🟡
- ✅ Lista de sesiones pasadas con duración, series y volumen.
- ✅ Borrar una sesión o todo el historial.
- ✅ Detalle de una sesión (series por ejercicio, volumen y 1RM estimado).
- ✅ Durante la sesión: pantalla siempre encendida, vibración configurable y avisos por voz (descanso y próxima serie).
- ✅ Avisos: "¿Seguís entrenando?" (15 y 60 min sin actividad) y recordatorio semanal para entrenar (días y hora).
- ✅ Rangos de fuerza (Hierro → Élite) por ejercicio, músculo y general, con serie objetivo para el siguiente rango; se avisa
  al subir de rango al terminar una sesión (`src/utils/rankings.ts`, derivados de los coeficientes del peso inicial).
- ✅ Importar el historial desde Hevy y Strong (CSV): vista previa, emparejamiento de ejercicios, omisión de duplicados
  y progreso con cancelación (`src/utils/import/`, `src/services/importService.ts`).
- ✅ Racha (hasta 2 días de descanso no la cortan), mejor racha, calendario de constancia (1/3/6/12 meses) y
  aviso de "racha en riesgo" a las 20 h del último día.
- ✅ Ficha por ejercicio: récords (mayor peso, 1RM estimado, serie y sesión de más volumen, más reps),
  gráfico de 1RM / peso máximo / volumen, guía de técnica, historial y nota propia (sincronizada).
- ✅ Aviso de "¡Nuevo récord!" durante la sesión.
- ⬜ Volumen semanal por grupo muscular.

## Iteración 7 — Pulido y publicación 🟡
- ✅ EAS Build: development ("Overload Fit (Dev)", instalable al lado), preview (APK) y production (AAB).
- ✅ Ícono propio (adaptativo y monocromo) y tema claro/oscuro automático.
- ⬜ **Requisitos de Play Store:** borrar la cuenta desde la app, política de privacidad, formulario de
  seguridad de los datos y declaración del permiso de alarma exacta.
- ⬜ SMTP propio en Supabase (el gratuito manda ~2 emails por hora).
- 🟡 Ajustes: ✅ kg/lb (todo se guarda en kg; en lb los incrementos son de 5/10 lb), ✅ descanso por defecto,
  ✅ perfil (sexo y experiencia) · ⬜ incremento manual por ejercicio.
- ✅ Reporte de errores y logs de producción con Sentry.
- ✅ Onboarding corto y salteable (unidad, sexo, experiencia y peso corporal).
- ✅ Peso corporal: registro por día, gráfico por período, mínimo, máximo y cambio (sincronizado).

## Después (backlog)
- Deload automático tras varias sesiones sin progresar.
- Progresión basada en RPE.
- Exportar a CSV.
