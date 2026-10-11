# Roadmap por iteraciones

Cada iteración termina con algo usable en el dispositivo. El sync va al final a propósito:
la app tiene que funcionar 100% offline primero, y la nube se suma como backup.

## Iteración 0 — Setup
- `npx create-expo-app` con template TypeScript + expo-router; mover los archivos de `src/` y `supabase/`.
- `tsconfig`: `strict`, `noUncheckedIndexedAccess`, path alias `@/` → `src/`.
- ESLint + Prettier, Jest (`jest-expo`) y un primer test de `progressiveOverload.ts`.
- Instalar `expo-sqlite`, `zustand`, `expo-crypto` (UUID), `@supabase/supabase-js`, `@react-native-community/netinfo`.
- **Listo cuando:** la app arranca, crea la DB local y lista el catálogo base en consola.

## Iteración 1 — Capa de datos local
- `mappers.ts` + repositorios: `ExerciseRepository`, `SplitRepository`, `WorkoutRepository`.
- Toda escritura setea `updated_at = now` y `sync_status = 'pending'`; los borrados son soft.
- Tests de repositorios contra SQLite en memoria.
- **Listo cuando:** se puede hacer CRUD de cada entidad desde código.

## Iteración 2 — Catálogo de ejercicios
- `ExerciseCatalogScreen` con filtro por grupo muscular y búsqueda por nombre.
- `CreateExerciseScreen` para ejercicios custom.
- **Listo cuando:** se navega el catálogo y se crean ejercicios propios.

## Iteración 3 — Constructor de rutinas (Splits)
- Paso 1: `SelectTemplateScreen` → crea `split_configs` + `split_days` a partir de `generateDayNames()`.
  Para "Personalizado": definir cantidad y nombre de los días.
- Paso 2: `EditDayScreen` → agregar ejercicios desde el catálogo, configurar series, rango de reps,
  descanso e incremento; reordenar (drag & drop) y quitar.
- `useRoutineBuilderStore` como ViewModel; todo en una transacción al confirmar.
- Marcar un split como activo.
- **Listo cuando:** se arma un Torso/Pierna completo de punta a punta.

## Iteración 4 — Sesión activa + sobrecarga progresiva
- `HomeScreen`: sugiere el próximo día del split activo (el siguiente al último entrenado).
- Al iniciar: crear `workout_log`, buscar la última sesión de ese `split_day` y calcular
  `calculateWorkoutProgression()`; precargar peso y reps sugeridos en cada serie.
- `SetRow`: editar peso/reps, checkbox → guarda en SQLite al instante y arranca el `RestTimer`
  con el `rest_seconds` del ejercicio (vibración + notificación local al terminar, incluso en segundo plano).
- Series extra, de calentamiento y ejercicios "al vuelo".
- Recuperar una sesión sin terminar si la app se cerró.
- **Listo cuando:** se entrena un día completo sin conexión y la próxima sesión muestra la progresión correcta.

## Iteración 5 — Auth + sincronización con Supabase
- Aplicar `supabase/migrations/0001_init.sql` y `supabase/seed.sql`.
- Login (email/magic link; Apple/Google después). Sesión guardada en `expo-secure-store`.
- `SyncService`:
  - **Push:** filas `pending` por tabla en orden de dependencia (`SYNCED_TABLES`) → `upsert` → `synced`.
  - **Pull:** `updated_at > sync_state.last_pulled_at` por tabla → upsert local.
  - **Conflictos:** last-write-wins por `updated_at`; los registros de sesiones pasadas casi nunca chocan.
- Disparadores: al recuperar red (NetInfo), al volver a primer plano, al terminar un entrenamiento.
- Indicador de estado de sync en la UI.
- **Listo cuando:** se entrena offline en el teléfono A y los datos aparecen en el teléfono B.

## Iteración 6 — Historial y progreso
- Lista de sesiones pasadas y detalle.
- Por ejercicio: gráfico de peso de trabajo, 1RM estimado (Epley) y volumen.
- Volumen semanal por grupo muscular (con los grupos secundarios).

## Iteración 7 — Pulido y publicación
- Ajustes: unidad kg/lb, incremento por defecto, descanso por defecto, tema oscuro.
- Onboarding, estados vacíos, accesibilidad.
- Sentry, EAS Build y beta en TestFlight / Play Console.

## Después (backlog)
- Deload automático tras varias sesiones sin progresar.
- Progresión basada en RPE.
- Supersets, plantillas con ejercicios precargados, exportar a CSV.
