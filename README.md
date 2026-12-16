# ExplorIA API

Backend en **NestJS 11 + Fastify**, **MongoDB (Mongoose)** y **Redis Stack (caché, colas y búsqueda vectorial RAG)**.

## Arquitectura

Monolito modular con **Arquitectura Hexagonal / Clean pragmática** en **3 carpetas por módulo** y convención **camelCase**:

```text
src/
├── main.ts
├── app.module.ts
├── modules/
│   ├── auth/            # Registro, login JWT, recuperación de contraseña
│   ├── chatbot/         # Chat conversacional, recomendaciones IA, STT/TTS, imágenes y métricas
│   ├── credits/         # Compra, aprobación/cancelación y consumo atómico de créditos
│   ├── notifications/   # Creación de notificaciones de usuario
│   ├── packages/        # Catálogo y gestión de paquetes de créditos
│   ├── plans/           # Catálogo de planes disponibles
│   ├── rag/             # Ingesta y búsqueda vectorial (Gemini Embeddings + RediSearch)
│   ├── subscriptions/   # Solicitud, aprobación/cancelación y cron de vencimientos
│   └── users/           # Perfil de usuario y foto en S3
└── Shared/
    ├── Domain/          # Errores base (DomainError) y enums compartidos
    └── Infrastructure/  # Config tipada (AppConfigService), filtros HTTP, guards, i18n, Gemini, S3, Speech
```

### Estructura de cada módulo

```text
src/modules/<modulo>/
├── domain/              # Entidades, reglas puras, errores de dominio y puertos (Symbol + interface)
├── application/         # Casos de uso (lógica real) + tests unitarios con puertos en memoria
├── infrastructure/      # Adaptadores: http/ (controllers + DTOs), persistence/ (Mongoose), storage/, ai/, cron/
└── <modulo>.module.ts   # Inyección de dependencias; exporta solo puertos o casos de uso públicos
```

### Reglas de dependencia (verificadas por ESLint)
- **`domain/`**: no puede importar `@nestjs/*`, `mongoose`, `application/` ni `infrastructure/`.
- **`application/`**: depende solo de `domain/` (y puertos/casos de uso exportados de otros módulos); nunca importa `infrastructure/` ni `mongoose`.
- **`infrastructure/`**: implementa los puertos de `domain/` y expone HTTP/cron.
- **Errores de dominio**: los casos de uso lanzan subclases de `DomainError`; `DomainErrorFilter` los traduce a respuestas HTTP + i18n.
- **Configuración**: centralizada y validada al arrancar en `AppConfigService` (`src/Shared/Infrastructure/Config/Env/`).

## Entorno local

### 1. Levantar MongoDB y Redis Stack
```bash
docker compose up -d
```
- MongoDB: `localhost:27018` (`exploria_db`)
- Redis Stack (con RediSearch para RAG): `localhost:6379` (UI RedisInsight en `http://localhost:8001`)

### 2. Variables de entorno y credenciales
1. Copia `.env.example` a `.env` y completa tus claves.
2. Para Google Speech-to-Text / Text-to-Speech, coloca el JSON de cuenta de servicio en `secrets/SpeechToText.json` (ignorado por git y Docker) o define `GOOGLE_APPLICATION_CREDENTIALS` en `.env`.

### 3. Instalar y ejecutar
```bash
pnpm install
pnpm run start:dev
```

## Comandos principales

```bash
pnpm run build      # Compila NestJS + resuelve alias @/
pnpm run test       # Ejecuta todos los tests unitarios (sin depender de Mongo/Redis)
pnpm run lint       # ESLint (incluye reglas de arquitectura en src/modules)
pnpm run start:prod # Ejecuta dist/main
```

## Documentación OpenAPI (Swagger) y roles Admin
- En desarrollo (`NODE_ENV !== 'production'`), Swagger UI está disponible en `http://localhost:3001/docs` (spec JSON en `/docs-json`).
- Las rutas `/api/v1/back-office/*`, `/api/v1/landing/rag/upsert` y `/api/v1/landing/chat/metrics/*` requieren rol `ADMIN`. Para promover un usuario en Mongo local:
```bash
docker exec exploria_mongodb mongosh exploria_db --eval "db.users.updateOne({ email: 'tu@email.com' }, { \$set: { role: 'ADMIN' } })"
```
