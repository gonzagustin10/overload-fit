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
├── src/
│   ├── app/                     # ✅ Rutas (expo-router): solo componen screens
│   ├── components/              # UI reutilizable y "tonta"
│   │   ├── common/              # Button, Card, NumberStepper, EmptyState
│   │   ├── routine/             # SplitTemplateCard, DayCard, RoutineExerciseRow
│   │   └── workout/             # ExerciseCard, SetRow (checkbox), RestTimer, SuggestionBadge
│   ├── screens/                 # Views (MVVM): sin lógica de negocio
│   │   ├── auth/                # LoginScreen
│   │   ├── home/                # HomeScreen (próximo día del split activo)
│   │   ├── routineBuilder/      # Paso 1: SelectTemplateScreen · Paso 2: EditDayScreen
│   │   ├── exercises/           # ExerciseCatalogScreen (filtro por grupo), CreateExerciseScreen
│   │   ├── workout/             # ActiveWorkoutScreen, WorkoutSummaryScreen
│   │   └── history/             # HistoryScreen, ExerciseProgressScreen
│   ├── store/                   # ViewModels con Zustand
│   │   ├── useAuthStore.ts
│   │   ├── useRoutineBuilderStore.ts
│   │   ├── useActiveWorkoutStore.ts
│   │   └── useSyncStore.ts
│   ├── db/                      # Capa de datos local
│   │   ├── database.ts          # ✅ apertura, migraciones (PRAGMA user_version), seed
│   │   ├── schema.ts            # ✅ DDL SQLite
│   │   ├── seedExercises.ts     # ✅ catálogo base (IDs fijos compartidos con Supabase)
│   │   ├── mappers.ts           # fila snake_case ↔ modelo camelCase
│   │   └── repositories/        # ExerciseRepository, SplitRepository, WorkoutRepository
│   ├── services/                # Integraciones externas
│   │   ├── supabaseClient.ts
│   │   ├── authService.ts
│   │   ├── syncService.ts       # push pending / pull incremental / resolución de conflictos
│   │   └── networkService.ts    # @react-native-community/netinfo → dispara sync
│   ├── types/
│   │   └── types.ts             # ✅ modelos de dominio
│   └── utils/
│       ├── progressiveOverload.ts  # ✅ doble progresión (funciones puras)
│       ├── splitTemplates.ts       # ✅ plantillas del Paso 1
│       ├── uuid.ts
│       └── dates.ts
├── supabase/
│   ├── migrations/0001_init.sql # ✅ esquema remoto + RLS
│   └── seed.sql                 # ✅ catálogo base (generado desde seedExercises.ts)
└── docs/ROADMAP.md              # ✅ plan por iteraciones
```

✅ = ya incluido en este paso.

## Decisiones clave

| Decisión | Motivo |
|---|---|
| UUID generados en el cliente | Crear registros offline sin colisiones al sincronizar |
| Soft delete (`deleted_at`) | Un borrado tiene que llegar a los demás dispositivos |
| `updated_at` por trigger en Postgres | Cursor confiable para el pull incremental |
| Catálogo base con IDs fijos | El mismo ejercicio tiene el mismo ID local y remoto: no hay duplicados |
| `split_day_name` duplicado en `workout_logs` | El historial sobrevive si el usuario renombra o borra el día |
| `weight_increment_kg` por ejercicio | +2.5 kg en press, pero +5 kg en prensa o sentadilla |
| Series de calentamiento (`is_warmup`) | No cuentan para decidir la progresión |

## Doble progresión (`src/utils/progressiveOverload.ts`)

1. Toma las series **completadas y sin calentamiento** de la última sesión de ese día.
2. Peso de trabajo = el mayor peso usado (los back-off sets no cuentan).
3. Si todas las series objetivo a ese peso llegaron al **tope** del rango → `+incremento` y se vuelve al **piso**.
4. Si no → se mantiene el peso y cada serie apunta a `+1` rep (o `+2` si está a 3 o más reps del tope), con techo en el tope del rango.
5. Sin historial → `start`: el usuario elige el peso inicial.

Ejemplo con 3×6-8: `8/8/8 @ 40 kg` → **42.5 kg × 6/6/6** · `8/7/6 @ 40 kg` → **40 kg × 8/8/7**.
