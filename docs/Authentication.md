# Authentication & Session Management Documentation

## 1. Overview & Architecture

The application uses a **Multi-Tenant Dual-Token Authentication System** built for high security, token revocation capability, and seamless user experience across multiple organizations.

In our multi-tenant model:
* A **User** represents a global human identity (email + password hash).
* An **Organization** represents an isolated tenant (a company).
* An **Organization Member** connects a user to an organization with a designated role.
* A user can belong to **zero, one, or multiple organizations**.

---

## 2. Token Strategy: Dual-Token Architecture

| Token Type | Lifetime | Delivery & Storage | Contained Data | Purpose |
| :--- | :--- | :--- | :--- | :--- |
| **Access Token** | 15 Minutes | JSON Response body → Client memory (`Authorization: Bearer <token>`) | `userId`, `orgId` | Authenticates short-term API requests without querying the DB on every request. |
| **Refresh Token** | 30 Days | Secure `httpOnly` Cookie (`/api/auth`) | 64-character random hex secret | Renews expired access tokens. Hashed (SHA-256) before storing in the database. |

### Why This Design?
1. **XSS Protection**: The long-lived refresh token is stored in an `httpOnly`, `sameSite="strict"` cookie. JavaScript in the browser cannot read or steal it.
2. **Database Breach Protection**: The database **never** stores the raw refresh token. It only stores `SHA-256(rawToken)`. Even if the database is leaked, attackers cannot forge or use the hashes to hijack sessions.
3. **Session Revocation**: When a user logs out, the refresh token is marked as `is_revoked = true` in PostgreSQL. Active sessions can be audited and terminated at any time.

---

## 3. Core Workflows & Lifecycles

### Flow A: Login (Single Organization vs Multi-Organization)

```mermaid
sequenceDiagram
    autonumber
    actor Client
    participant Controller as Auth.Controller
    participant Service as auth.service
    participant Repo as auth.repository
    participant DB as PostgreSQL

    Client->>Controller: POST /api/auth/login { email, password }
    Controller->>Service: login({ email, password, deviceInfo, ipAddress })
    Service->>Repo: findUserByEmail(email)
    Repo->>DB: SELECT * FROM users WHERE email = $1
    DB-->>Repo: User record
    Service->>Service: comparePassword(password, hash)
    Service->>Repo: getUserMembership(userId)
    Repo->>DB: JOIN organization_members, organizations, roles
    DB-->>Repo: Memberships array

    alt User has 0 memberships
        Service-->>Controller: throw USER_NOT_MEMBER_OF_ANY_ORGANIZATION
        Controller-->>Client: 403 Forbidden
    else User has multiple memberships
        Service-->>Controller: { requireOrgSelection: true, organizations: [...], userId }
        Controller-->>Client: 200 OK (Org selection required)
    else User has exactly 1 membership
        Service->>Service: issueSession({ userId, orgId })
        Service->>Repo: storeRefreshToken({ tokenHash, expiresAt, ... })
        Repo->>DB: INSERT INTO refresh_tokens
        Service-->>Controller: { accessToken, refreshToken, organizationId }
        Controller->>Client: Set-Cookie: refresh-token (httpOnly) + 200 { accessToken, organizationId }
    end
```

---

### Flow B: Selecting an Organization (Multi-Org Users)

When a user belongs to more than one company, the client prompts them to pick an organization, then calls `/api/auth/select-org`:

```mermaid
sequenceDiagram
    autonumber
    actor Client
    participant Controller as Auth.Controller
    participant Service as auth.service
    participant Repo as auth.repository
    participant DB as PostgreSQL

    Client->>Controller: POST /api/auth/select-org { userId, orgId }
    Controller->>Service: selectOrganization({ userId, orgId, deviceInfo, ipAddress })
    Service->>Repo: isUserMemberOfOrg(userId, orgId)
    Repo->>DB: SELECT 1 FROM organization_members WHERE user_id = $1 AND organization_id = $2
    DB-->>Repo: true / false
    alt Not a member
        Service-->>Controller: throw USER_NOT_MEMBER_OF_ORGANIZATION
        Controller-->>Client: 403 Forbidden
    else Is verified member
        Service->>Service: issueSession({ userId, orgId })
        Service->>Repo: storeRefreshToken({ tokenHash, expiresAt, ... })
        Repo->>DB: INSERT INTO refresh_tokens
        Service-->>Controller: { accessToken, refreshToken, organizationId }
        Controller->>Client: Set-Cookie: refresh-token (httpOnly) + 200 { accessToken, organizationId }
    end
```

---

### Flow C: Silent Access Token Refresh

When an access token expires (after 15 minutes), the client automatically requests a new access token without requiring the user to re-enter credentials:

```mermaid
sequenceDiagram
    autonumber
    actor Client
    participant Controller as Auth.Controller
    participant Service as auth.service
    participant Repo as auth.repository
    participant DB as PostgreSQL

    Client->>Controller: POST /api/auth/refresh-token (Cookie sent automatically)
    Controller->>Service: refreshAccessToken({ rawRefreshToken })
    Service->>Service: tokenHash = hashToken(rawRefreshToken)
    Service->>Repo: findValidRefreshToken(tokenHash)
    Repo->>DB: SELECT * FROM refresh_tokens WHERE token_hash = $1
    DB-->>Repo: Stored token row

    alt Missing / Revoked / Expired
        Service-->>Controller: throw INVALID_REFRESH_TOKEN
        Controller-->>Client: 401 Unauthorized (Session Expired)
    else Token is valid
        Service->>Service: signAccessToken({ userId, orgId })
        Service-->>Controller: { accessToken }
        Controller-->>Client: 200 OK { accessToken }
    end
```

---

### Flow D: Logout

```mermaid
sequenceDiagram
    autonumber
    actor Client
    participant Controller as Auth.Controller
    participant Service as auth.service
    participant Repo as auth.repository
    participant DB as PostgreSQL

    Client->>Controller: POST /api/auth/logout (Cookie sent)
    Controller->>Service: logout({ rawRefreshToken })
    Service->>Repo: revokeRefreshToken(tokenHash)
    Repo->>DB: UPDATE refresh_tokens SET is_revoked = true, revoked_at = now()
    Controller->>Client: Clear-Cookie: refresh-token + 200 OK { message: "Logged out successfully" }
```

---

## 4. Middleware & Request Protection

### 1. `authenticate` Middleware (`src/middleware/Authenticate.js`)
* Validates `Authorization: Bearer <token>` in incoming requests.
* Decodes the JWT access token and attaches the authenticated context to `req.user`:
  ```javascript
  req.user = {
    userId: payload.userId,
    orgId: payload.orgId,
  };
  ```
* Returns `401 Unauthorized` if the token is missing, expired, or tampered with.

### 2. `authorize(requiredPermission)` Middleware (`src/middleware/Authorize.js`)
* Enforces Role-Based Access Control (RBAC).
* Queries the user's role and associated permissions within their active organization.
* Verifies whether `requiredPermission` (e.g. `'leads.create'`, `'deals.update'`) is present.
* Returns `403 Forbidden` if the user's role lacks the permission.

---

## 5. API Endpoints Reference

### 1. Login
* **Method**: `POST`
* **Path**: `/api/auth/login`
* **Request Body**:
  ```json
  {
    "email": "user@example.com",
    "password": "SecurePassword123"
  }
  ```
* **Response (Single Organization)**:
  * **Status**: `200 OK`
  * **Cookie**: `refresh-token=<hash>; HttpOnly; SameSite=Strict; Path=/api/auth`
  * **Body**:
    ```json
    {
      "accessToken": "eyJhbGciOi...",
      "organizationId": "a1b2c3d4-..."
    }
    ```
* **Response (Multiple Organizations - Selection Required)**:
  * **Status**: `200 OK`
  * **Body**:
    ```json
    {
      "requireOrgSelection": true,
      "userId": "u1v2w3x4-...",
      "organizations": [
        {
          "id": "org-uuid-1",
          "name": "Acme Corp",
          "slug": "acme",
          "role": "Owner"
        },
        {
          "id": "org-uuid-2",
          "name": "Beta LLC",
          "slug": "beta",
          "role": "Sales Rep"
        }
      ]
    }
    ```

---

### 2. Select Organization
* **Method**: `POST`
* **Path**: `/api/auth/select-org`
* **Request Body**:
  ```json
  {
    "userId": "u1v2w3x4-...",
    "orgId": "org-uuid-1"
  }
  ```
* **Response**:
  * **Status**: `200 OK`
  * **Cookie**: `refresh-token=<hash>; HttpOnly; SameSite=Strict; Path=/api/auth`
  * **Body**:
    ```json
    {
      "accessToken": "eyJhbGciOi...",
      "organizationId": "org-uuid-1"
    }
    ```

---

### 3. Refresh Access Token
* **Method**: `POST`
* **Path**: `/api/auth/refresh-token`
* **Headers**: `Cookie: refresh-token=<token>` (attached automatically by browser)
* **Response**:
  * **Status**: `200 OK`
  * **Body**:
    ```json
    {
      "accessToken": "eyJhbGciOi..."
    }
    ```

---

### 4. Logout
* **Method**: `POST`
* **Path**: `/api/auth/logout`
* **Headers**: `Cookie: refresh-token=<token>`
* **Response**:
  * **Status**: `200 OK`
  * **Clear-Cookie**: `refresh-token=; Path=/api/auth; Expires=Thu, 01 Jan 1970 00:00:00 GMT`
  * **Body**:
    ```json
    {
      "message": "Logged out successfully"
    }
    ```

---

## 6. Code Structure & File Map

```
server/src/
├── config/
│   ├── env.js                      # Environment loader & strict validator
│   └── db.js                       # PostgreSQL Pool connection
├── lib/
│   ├── hash.js                     # Bcrypt password hashing & crypto SHA-256 tokens
│   ├── jwt.js                      # JWT Access Token signing & verification
│   └── db.js                       # DB query helper with transaction support
├── modules/
│   └── Auth/
│       └── auth.repository.js      # Raw SQL queries for users, orgs & refresh tokens
├── controller/
│   └── Auth.Controller.js          # Express request/response handler & cookies
├── middleware/
│   ├── Authenticate.js             # JWT Bearer token validator (req.user)
│   ├── Authorize.js                # Organization RBAC permission checker
│   └── errorHandler.js             # Centralized JSON error response handler
├── routes/
│   └── Auth.routes.js              # Auth route definitions
├── utils/
│   └── AppError.js                 # Operational error class with HTTP status codes
├── auth.service.js                 # Business logic (tokens, org selection, verification)
├── app.js                          # Express application configuration & middleware
└── server.js                       # HTTP server entry point with graceful shutdown
```
