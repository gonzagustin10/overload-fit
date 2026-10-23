# Overload Fit

App móvil de gimnasio (iOS/Android): constructor de rutinas por Splits, registro de sesiones y
sobrecarga progresiva automática (doble progresión). Offline-first con Expo SQLite y backup en Supabase.

**Stack:** React Native + Expo + TypeScript (strict) · Expo SQLite · Supabase (Auth + Postgres) · Zustand.

📖 **Guía para usuarios:** [docs/GUIA_DE_USUARIO.md](docs/GUIA_DE_USUARIO.md) · 🗺️ [Roadmap](docs/ROADMAP.md)

## Comandos

Requisitos: Node 22+, un `.env` (copiá `.env.example`) y una cuenta en [expo.dev](https://expo.dev) para los builds.

### Probar en el teléfono

| Comando | Qué hace |
|---|---|
| `npm start` | Servidor de desarrollo para el **development build** (logs en vivo, Fast Refresh). Abrilo desde la app **"Overload Fit (Dev)"**. |
| `npm run start:clear` | Igual, limpiando la caché de Metro (usalo si algo se ve desactualizado o tras cambiar `metro.config.js`). |
| `npm run start:tunnel` | Igual, por túnel: cuando el teléfono no ve la PC en la red WiFi. |
| `npm run start:go` | Para abrir en **Expo Go** (sin notificaciones del descanso). |
| `npm run web` | Versión web, solo para revisar pantallas (SQLite en web es alpha). |
| `npm run logs:apk` | Logs de un APK `preview`/`production` instalado, vía USB (requiere `adb`). |

En la terminal de `npm start`: **`r`** recarga · **`j`** abre React Native DevTools (Console, Network, Components) · **`m`** menú de desarrollo · **`?`** todos los atajos.

### Calidad

| Comando | Qué hace |
|---|---|
| `npm run check` | **Todo junto**: typecheck + lint + tests + expo-doctor. Correrlo antes de commitear o buildear. |
| `npm run typecheck` | TypeScript estricto. |
| `npm run lint` / `npm run lint:fix` | ESLint (config de Expo) / con arreglos automáticos. |
| `npm test` / `npm run test:watch` | Tests con Jest / en modo watch. |
| `npm run doctor` | Diagnóstico de dependencias y configuración de Expo. |

### Builds (EAS)

| Comando | Qué hace |
|---|---|
| `npm run eas:login` | Inicia sesión en EAS (una sola vez por PC). |
| `npm run build:dev` | APK de **desarrollo** ("Overload Fit (Dev)"). Instalarlo una vez; recompilar solo si cambian dependencias nativas, plugins o permisos de `app.json`. |
| `npm run build:preview` | APK de **prueba** autónomo: corre `check`, sube el `.env` a EAS y compila. |
| `npm run build:prod` | Build de **producción** (AAB para Play Store), con los mismos pasos previos. |
| `npm run builds` | Lista los últimos builds con su link de descarga/QR. |
| `npm run env:push:preview` | Sube las variables del `.env` al entorno `preview` de EAS (lo hace `build:preview` solo). |

### Supabase

| Comando | Qué hace |
|---|---|
| `npm run seed:generate` | Regenera `supabase/seed.sql` desde el catálogo de la app (`src/db/seedExercises.ts`). Después, aplicar el SQL en Supabase. |

### Reporte de errores (Sentry)

En los builds de release (en desarrollo no se envía nada; ahí está la Console), proyecto `overload-fit` de la organización `prueba-19`:

- Crashes, errores no capturados y `log.error` → **Issues**.
- `log.info` / `log.warn` / `log.error` → **Explore → Logs**, con los emails enmascarados (`g***@gmail.com`).

No se mandan datos personales, ni trazas de rendimiento ni replays.

1. Crear cuenta y un proyecto **React Native** en https://sentry.io (plan Developer, gratis).
2. Copiar el DSN (Project Settings → Client Keys) a `EXPO_PUBLIC_SENTRY_DSN` en el `.env` y subirlo con `npm run env:push:preview` / `env:push:production`.
3. Para ver el código real en los stack traces (source maps): crear un Organization Auth Token y guardarlo como secret de EAS en cada entorno (ya está hecho en `preview` y `production`; la organización y el proyecto están en `app.config.js`). Sin él la app reporta igual, con stack traces minificados.
   ```bash
   npx eas-cli@latest env:create --name SENTRY_AUTH_TOKEN --value <token> --visibility secret --environment preview
   ```
4. Hacer un build nuevo: Sentry incluye código nativo, no llega por `eas update`.

### Variantes de la app

`app.config.js` arma dos variantes según `APP_VARIANT` (lo define cada perfil de `eas.json`), así se pueden tener las dos instaladas:

| Variante | Nombre | Android package | Scheme |
|---|---|---|---|
| `development` (y `npm start` en la PC) | Overload Fit (Dev) | `com.gonzagustin10.overloadfit.dev` | `overloadfit-dev://` |
| `preview` / `production` | Overload Fit | `com.gonzagustin10.overloadfit` | `overloadfit://` |

En Supabase (**Authentication → URL Configuration → Redirect URLs**) tienen que estar `overloadfit://**` y `overloadfit-dev://**`, para que el link del email vuelva a la variante que lo pidió.

### Flujo típico

```bash
npm start                # día a día: probar cambios en el teléfono con el development build
npm run check            # antes de commitear
npm run build:preview    # APK para QA o para compartir
```

## Arquitectura

MVVM + Clean Architecture simplificada + Repository Pattern:

```
Screen (View)  →  hook/store Zustand (ViewModel)  →  Repository  →  SQLite (fuente de verdad)
                                                                   ↘  SyncService  ↔  Supabase
```

- **La UI solo lee/escribe SQLite**, así funciona igual con o sin conexión.
- Toda escritura marca la fila `sync_status = 'pending'`. El `SyncService` sube las pendientes
  (push) y baja cambios remotos por `updated_at` (pull) cuando hay red.
- La lógica de negocio pura (progresión, plantillas) vive en `utils/` sin dependencias de React ni DB.

## Estructura de carpetas

```
overload-fit/
├── app.json / app.config.js     # Config de Expo; app.config.js arma las variantes (dev / preview / prod)
├── eas.json                     # Perfiles de EAS Build (development, preview, production)
├── src/
│   ├── app/                     # Rutas (Expo Router): solo componen pantallas
│   │   ├── (tabs)/              # Entrenar (index), routines/, exercises/, history/
│   │   ├── workout.tsx          # Sesión de entrenamiento en curso
│   │   ├── account.tsx          # Cuenta: login/registro, sync, cerrar sesión (modal)
│   │   ├── onboarding.tsx       # Unidad, sexo, experiencia y peso (salteable; Stack.Protected)
│   │   ├── settings.tsx         # Ajustes: perfil, kg/lb, descanso por defecto
│   │   ├── body-weight.tsx      # Peso corporal: gráfico por período y registros
│   │   ├── import.tsx           # Importar historial desde Hevy / Strong (CSV)
│   │   ├── ranks.tsx            # Rangos de fuerza: general, por músculo y por ejercicio
│   │   ├── exercise/[id].tsx    # Ficha del ejercicio: récords, gráfico, guía, nota, historial
│   │   ├── session/[id].tsx     # Detalle de una sesión finalizada
│   │   ├── +native-intent.tsx   # Reescribe deep links (link del email → Cuenta)
│   │   └── _layout.tsx          # Stack raíz, arranque de la app, anchor (tabs)
│   ├── components/              # UI reutilizable
│   │   ├── ui/                  # Button, Card, TextField (con ojo), Stepper, ConfirmDialog, StateView…
│   │   ├── charts/              # LineChart (react-native-svg)
│   │   ├── history/             # StreakCard, StreakPill, ConsistencyCalendar
│   │   ├── import/              # ImportFlow: SourceStep, PreviewStep, ResolveStep, ResultStep
│   │   ├── ranks/               # RankBadge, ExerciseRankCard, RanksOverview, RankRequirements
│   │   ├── profile/             # LogBodyWeightDialog
│   │   ├── routine/             # RoutineWizard, StructureStep, PlanStep, DaysStep, RoutineExerciseEditor, ExercisePickerModal
│   │   ├── workout/             # ExerciseCard, SetRow, SetTypeSheet, SetPill, SessionPreview, RestTimerBanner,
│   │   │                        #   PersonalRecordBanner, WorkoutSummaryModal
│   │   └── exercises/           # ExerciseFilterBar (búsqueda + grupo muscular), InjuryCaution
│   ├── store/                   # ViewModels con Zustand
│   │   ├── useAuthStore.ts      # Perfil local / cuenta, login, migración anon → cuenta, sesión vencida
│   │   ├── useRoutineStore.ts   # Rutinas y borrador del asistente
│   │   ├── useWorkoutStore.ts   # Sesión activa, autoguardado, timers, sugerencias
│   │   ├── useHistoryStore.ts   # Historial paginado y borrado
│   │   ├── useExerciseStore.ts  # Catálogo
│   │   ├── useProfileStore.ts   # Perfil (unidad, descanso, onboarding) y peso corporal
│   │   ├── useSettingsStore.ts  # Preferencias del dispositivo (no se sincronizan)
│   │   ├── useRecordsStore.ts   # Récords de la sesión en curso (aviso de "¡Nuevo récord!")
│   │   ├── useExerciseNotesStore.ts # Notas por ejercicio
│   │   └── useSyncStore.ts      # Estado de sincronización
│   ├── db/                      # Capa de datos local (SQLite)
│   │   ├── database.ts          # Apertura, migraciones (PRAGMA user_version) y seed
│   │   ├── schema.ts            # DDL
│   │   ├── seedExercises.ts     # Catálogo base (IDs fijos compartidos con Supabase)
│   │   ├── mappers.ts           # Fila snake_case ↔ modelo camelCase
│   │   ├── transaction.ts       # Transacciones (exclusivas en mobile)
│   │   ├── repositories/        # Exercise, Routine, Workout, Profile y BodyWeight; createRepositories
│   │   └── sync/                # LocalSyncDao y tableSpecs (filas pendientes, cursores, cambio de dueño)
│   ├── services/                # Integraciones externas
│   │   ├── supabase.ts          # Cliente (null si no hay .env)
│   │   ├── authService.ts       # Auth: login, registro, reenvío, link del email
│   │   ├── remoteStore.ts       # Lecturas/escrituras en Postgres
│   │   ├── syncService.ts       # Push de pendientes / pull incremental
│   │   ├── syncTriggers.ts      # Cuándo sincronizar (abrir, reconexión, primer plano, login)
│   │   ├── restNotifications.ts # Notificación de fin de descanso
│   │   ├── importFile.ts        # Elegir y leer el CSV (expo-document-picker + expo-file-system)
│   │   ├── rankSummary.ts       # Rangos que subieron con la sesión (para el resumen)
│   │   ├── importService.ts     # Guarda las sesiones importadas, de a una, con progreso y cancelación
│   │   ├── streakNotifications.ts # Aviso de racha en riesgo
│   │   └── workoutNotifications.ts # "¿Seguís entrenando?" y recordatorios semanales
│   ├── data/                    # Contenido estático propio: exerciseGuides (técnica del catálogo),
│   │                            #   startingLoadCoefficients (peso inicial estimado), trainingConstraints,
│   │                            #   planTemplates (planes predefinidos), importAliases (nombres de Hevy/Strong → catálogo)
│   │                            #   (equipamiento por lugar, ejercicios a cuidar por lesión)
│   ├── hooks/                   # useAppBootstrap, useAuthDeepLink, useExerciseDetail, useWorkoutCues (pantalla encendida, vibración, voz), useImportSession, useRanks
│   ├── theme/                   # Colores y tamaños (claro/oscuro)
│   ├── types/types.ts           # Modelos de dominio
│   └── utils/                   # Lógica pura: progressiveOverload, splitTemplates, nextSplitDay,
│                                #   workoutMetrics, workoutSummary, personalRecords, exerciseProgress, supersets, rankings, sessionRanks,
│                                #   warmup, sessionPreview, startingLoad, streak, consistency, workoutCues, planBuilder, csv,
│                                #   import/ (hevy, strong, exerciseMatcher, analyzeImport, workoutDrafts),
│                                #   units (kg/lb), bodyWeightStats, format, dates, logger, uuid
├── scripts/                     # generate-supabase-seed.mts
├── supabase/
│   ├── migrations/              # 0001_init (esquema + RLS), 0002_server_updated_at, 0003_linter_fixes,
│   │                            #   0004_profiles_body_weight, 0005_user_profiles_user_index, 0006_exercise_notes,
│   │                            #   0007_set_types_supersets
│   └── seed.sql                 # Catálogo base (generado con `npm run seed:generate`)
├── assets/                      # Ícono, ícono adaptativo, monocromo, splash; brand/ con el logo original
└── docs/
    ├── GUIA_DE_USUARIO.md       # Guía para usuarios finales
    └── ROADMAP.md               # Qué está hecho y qué falta
```

## Decisiones clave

| Decisión | Motivo |
|---|---|
| UUID generados en el cliente | Crear registros offline sin colisiones al sincronizar |
| Soft delete (`deleted_at`) | Un borrado tiene que llegar a los demás dispositivos |
| `updated_at` por trigger en Postgres | Cursor confiable para el pull incremental |
| Catálogo base con IDs fijos | El mismo ejercicio tiene el mismo ID local y remoto: no hay duplicados |
| `split_day_name` duplicado en `workout_logs` | El historial sobrevive si el usuario renombra o borra el día |
| Incremento según equipamiento | Máquinas y poleas +5 kg (una placa); barra, mancuernas y resto +2,5 kg. `weight_increment_kg` permite pisarlo por ejercicio |
| Series de calentamiento (`is_warmup`) | No cuentan para decidir la progresión |
| Progresión por serie | Cada serie progresa desde su propio peso: permite top set + bajada sin configurar rangos extra |

## Doble progresión serie por serie (`src/utils/progressiveOverload.ts`)

1. Toma las series **completadas y sin calentamiento** de la última sesión de ese ejercicio en ese día.
2. Cada serie objetivo se compara con la serie de la misma posición (si faltan, usa la última hecha).
3. Si esa serie llegó al **tope** del rango → su peso `+incremento` y apunta al **piso**.
   Si sobró margen, sube **dos incrementos** (p. ej. +5 kg en barra): con el 1RM estimado (Epley) de esa
   serie, si con el peso doble se llegaría al piso del rango + 1 rep, salta doble (`getIncrementSteps`).
4. Si no → mantiene su peso y apunta a `+1` rep (o `+2` si está a 3 o más reps del tope), con techo en el tope.
5. Sin historial → `start`: el usuario elige el peso inicial.

Las series pueden quedar con pesos distintos (top set + bajada) sin configurar nada; cuando todas
llegan al tope, suben juntas.

**Orden de la sesión.** Si la última vez el ejercicio se hizo en otro lugar que el de la rutina (se movió o
se reemplazó otro), `calculatePositionAwareProgression` lo tiene en cuenta: el orden real sale de la primera
serie completada de cada ejercicio (`getPositionShift`). Hecho **antes** (más descansado) → progresión
prudente, sin salto doble y de a +1 rep. Hecho **después** (con fatiga) → cada serie toma la mejor entre esa
sesión y la anterior (`bestSetsOf`), así un mal día no baja las metas.

Ejemplos con 3×6-8: `8/8/8 @ 40 kg` → **42.5 × 6/6/6** · `8/8/7 @ 40 kg` → **42.5×6, 42.5×6, 40×8** ·
`45×6, 40×8, 40×8` → **45×7, 42.5×6, 42.5×6**.
Con 3×6-10 en barra: `10/10/10 @ 60 kg` → **62.5 kg** · `12/12/12 @ 60 kg` → **65 kg** (salto doble).
