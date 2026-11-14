# Multi-Tenant SaaS CRM

A production-grade, multi-tenant CRM backend built with **Node.js**, **Express 5**, and **PostgreSQL (raw SQL)**. Features strict tenant data isolation, fine-grained Role-Based Access Control (RBAC), and a secure dual-token authentication system.

---

## 🚀 Features Implemented So Far

- [x] **Multi-Tenant Architecture**: Strict data isolation by `organization_id`.
- [x] **PostgreSQL Schema & Migrations**: 15 complete migration files (Organizations, Users, Roles, Permissions, Memberships, Refresh Tokens, Leads, Customers, Deals, Activities, Notes, Tasks, Audit Logs).
- [x] **RBAC Permission System**: 32 granular permissions seeded across 9 core business domains.
- [x] **Dual-Token Authentication System**:
  - Short-lived JWT Access Tokens (15 min) in memory / `Authorization: Bearer <token>`.
  - Long-lived Refresh Tokens (30 days) stored in secure, `httpOnly`, `sameSite="strict"` cookies.
  - Refresh tokens stored as **SHA-256 hashes** in PostgreSQL (raw tokens are never stored).
  - Soft revocation with session audit history (`is_revoked`, `revoked_at`).
- [x] **Multi-Organization Switch/Selection**:
  - Automatically issues active session if the user belongs to 1 organization.
  - Prompts for organization selection if the user belongs to multiple organizations.
- [x] **Middleware Protection**:
  - `authenticate`: Validates Bearer access tokens and extracts user context (`req.user = { userId, orgId }`).
  - `authorize(permission)`: Enforces RBAC permissions per organization.
  - `errorHandler`: Global operational & unhandled error handler.

---

## 🛠️ Tech Stack

* **Runtime**: Node.js
* **Framework**: Express 5
* **Database**: PostgreSQL (`pg` connection pool with transaction support)
* **Authentication**: JWT (`jsonwebtoken`) & `bcrypt`
* **Security**: `helmet`, `cors`, `cookie-parser`, SHA-256 token hashing

---

## 📂 Project Structure

```
Saas-crm/
├── docs/                           # Architecture, DB design & API specs
│   ├── about_project.md
│   ├── API_Design.md
│   ├── Architecture.md
│   ├── Authentication.md           # Full auth sequence diagrams & API reference
│   └── DB_Design.md
├── server/
│   ├── database/
│   │   ├── migrations/             # 15 SQL migration files
│   │   ├── seeds/                  # Permission seeds (32 permissions)
│   │   ├── migrate.js              # Migration runner
│   │   └── seed.js                 # Seed runner
│   ├── src/
│   │   ├── config/                 # Environment & PG pool config
│   │   │   ├── env.js
│   │   │   ├── db.js
│   │   │   └── defaultRoles.js     # Default system roles & permission sets
│   │   ├── controller/             # Request/response handlers
│   │   │   └── Auth.Controller.js
│   │   ├── lib/                    # JWT, Bcrypt & Database transaction helpers
│   │   ├── middleware/             # Authenticate, Authorize & ErrorHandler
│   │   ├── modules/
│   │   │   └── Auth/
│   │   │       ├── auth.repository.js # PostgreSQL SQL queries
│   │   │       ├── auth.service.js    # Login, select-org, refresh & logout
│   │   │       └── signup.service.js  # 5-step tenant registration transaction
│   │   ├── routes/                 # Express route definitions
│   │   │   └── Auth.routes.js
│   │   ├── utils/                  # AppError class
│   │   ├── app.js                  # Express application setup
│   │   └── server.js               # Server boot & graceful shutdown
│   ├── .env.example
│   └── package.json
└── README.md
```

---

## 🔑 Authentication Endpoints

| Method | Endpoint | Description | Auth Required |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/signup` | Create tenant workspace (User + Org + Roles + Membership) | No |
| `POST` | `/api/auth/login` | Authenticate user; returns tokens or org selection list | No |
| `POST` | `/api/auth/select-org` | Select active org when belonging to multiple orgs | No |
| `POST` | `/api/auth/refresh-token` | Exchange refresh token cookie for a new access token | Cookie |
| `POST` | `/api/auth/logout` | Revoke refresh token and clear cookie | Cookie |
| `GET` | `/health` | Server health check | No |

For detailed request and response payloads, see [docs/Authentication.md](docs/Authentication.md).

---

## ⚙️ Getting Started

### 1. Prerequisites
- Node.js (v18+)
- PostgreSQL (v14+)

### 2. Environment Setup
Navigate to the `server/` directory and configure environment variables:
```bash
cd server
cp .env.example .env
```
Fill in your database URL and JWT secrets in `server/.env`.

### 3. Install Dependencies
```bash
npm install
```

### 4. Run Database Migrations & Seeds
```bash
npm run migrate
npm run seed
```

### 5. Start the Server
```bash
# Development (with nodemon)
npm run dev

# Production
npm start
```

Health check will be available at: `http://localhost:5000/health`.
