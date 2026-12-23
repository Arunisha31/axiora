# AXIORA

## EC2 setup

On an Ubuntu EC2 host, clone the repository and run:

```bash
cd ~/axiora
chmod +x scripts/setup-ec2.sh
./scripts/setup-ec2.sh
```

The script generates and saves a secure `POSTGRES_PASSWORD` in the root `.env`
file, sets it on PostgreSQL (including an existing data volume), builds and
starts Compose, and restricts `.env` permissions to the owning user.

Do not commit `.env`. To use a specific password instead, create `.env` with:

```dotenv
POSTGRES_PASSWORD=your_alphanumeric_password
```

Use only letters, numbers, `_`, or `-` for the Compose database URL.

AXIORA is a modular ERP foundation for React, NestJS, PostgreSQL, Prisma, and Keycloak.

## Local setup

1. Copy `.env.example` to `.env`.
2. Copy `backend/.env.example` to `backend/.env`.
3. Copy `frontend/.env.example` to `frontend/.env`.
4. Start infrastructure: `docker compose up -d postgres keycloak`.
5. Generate Prisma client and migrate:
   - `cd backend`
   - `npx prisma generate`
   - `npx prisma db push`
6. Start backend: `npm run start:dev`
7. Start frontend: `cd ../frontend && npm run dev`

Development URLs:

- Frontend: http://localhost:5173
- Backend: http://localhost:3000/api
- Keycloak: http://localhost:8080
- Realm: `axiora`

The Keycloak realm and bootstrap users are development-only. Configure production identities, secrets, HTTPS, themes, and policies separately.

## Authentication notes

- Keycloak owns credentials and password flows.
- The application database stores Keycloak subject mappings and organization memberships.
- Frontend tokens are held by Keycloak and not persisted by AXIORA.
- Tenant APIs require `x-organization-id` and verify membership for the authenticated subject.
- The frontend uses Authorization Code Flow with PKCE.
