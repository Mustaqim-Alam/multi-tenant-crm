---->>>>>> If a invitation has sent to any user to join the organization and from organization someone want to delete the role which invataion has already sent it will restirict by the postgress becouse we have passed on delete restrict.




# Order of writing code 
1.  src/config/env.js          → load + validate env vars at startup
2.  src/config/db.js           → create the pg Pool (needs env)
3.  src/utils/AppError.js      → custom error class (everything else throws this)
4.  src/lib/db.js              → query wrapper + withTransaction (needs db pool)
5.  src/lib/jwt.js             → sign/verify access + refresh tokens
6.  src/middleware/errorHandler.js   → global error handler
7.  src/middleware/authenticate.js   → reads JWT, attaches req.user
8.  src/middleware/authorize.js      → checks req.user.permissions
9.  src/app.js                 → express setup, middleware, mount routes
10. src/server.js              → starts the HTTP server
    --- server boots here, test with curl ---
11. src/modules/auth/auth.repository.js
12. src/modules/auth/auth.service.js
13. src/modules/auth/auth.validation.js
14. src/modules/auth/auth.controller.js
15. src/modules/auth/auth.routes.js
    --- test register/login/refresh/logout ---
16. src/modules/organizations/organizations.repository.js
17. src/modules/organizations/organizations.service.js   ← the big one (5-step transaction)
18. src/modules/organizations/organizations.validation.js
19. src/modules/organizations/organizations.controller.js
20. src/modules/organizations/organizations.routes.js
