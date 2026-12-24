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

- Frontend homepage: http://localhost:5173 (or `http://<EC2-PUBLIC-IP>:5173` when port 5173 is exposed in the EC2 security group)
- Docker Compose frontend mapping: host port `5173` → container port `80`
- Backend: http://localhost:3000/api
- Keycloak: http://localhost:8080
- Realm: `axiora`

The Keycloak realm and bootstrap users are development-only. Configure production identities, secrets, HTTPS, themes, and policies separately.

## Development organization and role seed

After PostgreSQL and Keycloak are running and the Prisma schema has been applied, seed the demo organization and development accounts without deleting any database or Keycloak data:

```powershell
cd backend
$env:KEYCLOAK_ADMIN="admin"
$env:KEYCLOAK_ADMIN_PASSWORD="admin-dev-only"
$env:AXIORA_DEV_PASSWORD="<development-only-password>"
npm run seed:development
```

The seed creates or uses the following development usernames, assigns exactly one AXIORA realm role to each, creates `AXIORA General Hospital`, and creates verified Prisma memberships:

- `axiora.admin` - `ORG_ADMIN`
- `axiora.hr` - `HR`
- `axiora.receptionist` - `RECEPTIONIST`
- `axiora.doctor` - `DOCTOR`
- `axiora.nurse` - `NURSE`
- `axiora.manager` - `MANAGER`

Use `AXIORA_DEV_PASSWORD` for their development password. These accounts are development-only and must not be used in production. The seed never grants a role to a newly registered or unknown user; application roles and organization memberships are explicitly provisioned.

## Docker Compose deployment on EC2

From the repository directory on Ubuntu EC2:

```bash
cd ~/axiora
git pull
sudo docker compose up -d --build
sudo docker compose ps
```

The frontend is published on host port `5173`. Open `http://<EC2-PUBLIC-IP>:5173`.
Opening the public-IP homepage over plain HTTP is supported. Browser Web Crypto/PKCE
authentication is not reliable for a remote HTTP IP. For authentication, use:

- HTTPS with a DNS hostname and valid certificate, or
- `http://localhost:5173`/`http://localhost:8080` through an SSH tunnel.

For a direct public-IP deployment, set build-time frontend URLs in the EC2 root `.env`
and add matching Keycloak client redirect URIs:

```dotenv
VITE_API_URL=http://<EC2-PUBLIC-IP>:3000/api
VITE_KEYCLOAK_URL=http://<EC2-PUBLIC-IP>:8080
VITE_KEYCLOAK_REALM=axiora
VITE_KEYCLOAK_CLIENT_ID=axiora-frontend
```

Then rebuild:

```bash
sudo docker compose build --no-cache frontend
sudo docker compose up -d frontend
```

Plain HTTP authentication from a remote EC2 IP is not a secure-context PKCE deployment.
Use HTTPS or localhost tunneling for sign-in.

### Leave Management migration and reconciliation

After pulling the Leave Management changes, back up PostgreSQL before applying the
additive migration. These commands do not reset the database or remove Docker volumes:

```bash
cd ~/axiora
git pull
sudo docker compose up -d postgres
sudo docker compose exec -T postgres pg_dump -U axiora -d axiora > "$HOME/axiora-before-leave-$(date +%Y%m%d-%H%M%S).sql"
sudo docker compose build backend frontend
sudo docker compose run --rm backend npm run prisma:migrate
sudo docker compose up -d backend frontend
sudo docker compose ps
```

Approved future leave is reconciled to attendance only when each date arrives. Run the
idempotent reconciler after deployment and schedule it periodically (for example, every
15 minutes) on the EC2 host:

```bash
sudo docker compose run --rm backend npm run leaves:reconcile
```

The command reports unresolved attendance conflicts and exits nonzero while conflicts
remain; HR must resolve them in the leave request details page.

## Authentication notes

- Keycloak owns credentials and password flows.
- The application database stores Keycloak subject mappings and organization memberships.
- Frontend tokens are held by Keycloak and not persisted by AXIORA.
- Tenant APIs require `x-organization-id` and verify membership for the authenticated subject.
- The frontend uses Authorization Code Flow with PKCE.
- The public homepage does not initialize Keycloak. The Sign in action routes to `/login`,
  which initializes Keycloak and starts Authorization Code Flow with PKCE.
- Remote plain-HTTP public-IP sign-in is not a secure context. Use HTTPS or
  `http://localhost` through an SSH tunnel for authentication.
- Authentication initialization is route-aware: public routes do not initialize
  Keycloak, while `/login`, protected routes and direct browser navigation do.
- Temporary browser diagnostics for authentication use `[AXIORA auth]` console entries.
- AXIORA organization onboarding is not implemented in the current frontend/backend.
  The public homepage registration action therefore reports this limitation rather than
  submitting a dummy organization registration. Keycloak "Register Now" is account
  registration, not organization onboarding, until an onboarding workflow is connected.
