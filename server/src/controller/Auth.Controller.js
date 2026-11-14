const authService = require("../modules/Auth/auth.service");
const signUpService = require("../modules/Auth/signup.service");

const REFRESH_TOKEN_NAME = "refresh-token";
const REFRESH_COOKIE_OPTIONS = {
  httpOnly: true, // Prevents client-side scripts from accessing the cookie
  sameSite: "strict",
  secure: process.env.NODE_ENV === "production", // HTTPS only in production
  maxAge: 30 * 24 * 60 * 60 * 1000, // 30 days
  path: "/api/auth",
};

// Login the user and return access token + HTTP-only refresh token cookie
async function login(req, res, next) {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res
        .status(400)
        .json({ message: "Email and password are required" });
    }

    const result = await authService.login({
      email,
      password,
      deviceInfo: req.headers["user-agent"],
      ipAddress: req.ip,
    });

    // If the user has multiple memberships, return the list of organizations for selection
    if (result.requireOrgSelection) {
      return res.status(200).json({
        requireOrgSelection: true,
        organizations: result.organizations,
        userId: result.userId,
      });
    }

    // Set the refresh token in a secure, HTTP-only cookie
    res.cookie(REFRESH_TOKEN_NAME, result.refreshToken, REFRESH_COOKIE_OPTIONS);

    // Return the access token and active organization ID
    return res.status(200).json({
      accessToken: result.accessToken,
      organizationId: result.organizationId,
    });
  } catch (error) {
    if (error.message === "INVALID_CREDENTIALS") {
      return res.status(401).json({ message: "Invalid email or password" });
    }
    if (error.message === "USER_NOT_MEMBER_OF_ANY_ORGANIZATION") {
      return res
        .status(403)
        .json({ message: "User does not belong to any organization" });
    }
    return next(error);
  }
}

// Select an organization for the user if they belong to multiple organizations
async function selectOrg(req, res, next) {
  try {
    const { userId, orgId } = req.body;
    if (!userId || !orgId) {
      return res.status(400).json({ message: "userId and orgId are required" });
    }

    const result = await authService.selectOrganization({
      userId,
      organizationId: orgId,
      deviceInfo: req.headers["user-agent"],
      ipAddress: req.ip,
    });

    res.cookie(REFRESH_TOKEN_NAME, result.refreshToken, REFRESH_COOKIE_OPTIONS);

    return res.status(200).json({
      accessToken: result.accessToken,
      organizationId: result.organizationId,
    });
  } catch (error) {
    if (error.message === "USER_NOT_MEMBER_OF_ORGANIZATION") {
      return res
        .status(403)
        .json({ message: "User is not a member of the organization" });
    }
    return next(error);
  }
}

// Refresh the access token using the refresh token stored in the cookie
async function refreshToken(req, res, next) {
  try {
    const rawRefreshToken = req.cookies
      ? req.cookies[REFRESH_TOKEN_NAME]
      : null;
    if (!rawRefreshToken) {
      return res.status(401).json({ message: "Refresh token not found" });
    }

    const { accessToken } = await authService.refreshAccessToken({
      rawRefreshToken,
    });

    return res.status(200).json({ accessToken });
  } catch (error) {
    if (error.message === "INVALID_REFRESH_TOKEN") {
      return res
        .status(401)
        .json({ message: "Session expired, please login again" });
    }
    return next(error);
  }
}

// Logout the user by revoking the refresh token and clearing the cookie
async function logout(req, res, next) {
  try {
    const rawRefreshToken = req.cookies
      ? req.cookies[REFRESH_TOKEN_NAME]
      : null;

    if (rawRefreshToken) {
      await authService.logout({ rawRefreshToken });
    }

    res.clearCookie(REFRESH_TOKEN_NAME, { path: "/api/auth" });
    return res.status(200).json({ message: "Logged out successfully" });
  } catch (error) {
    return next(error);
  }
}

async function signup(req, res, next) {
  try {
    const { firstName, lastName, email, password, organizationName } = req.body;

    if (!firstName || !email || !password || !organizationName) {
      return res.status(400).json({
        error: "FirstName, email, Password and organizationName are required",
      });
    }

    if (typeof password !== "string" || password.length < 8) {
      return res
        .status(400)
        .json({ error: "Password must be at least 8 characters" });
    }

    const result = await signUpService.registerOrganization({
      firstName: firstName,
      lastName: lastName,
      email: email,
      password: password,
      organizationName: organizationName,
      deviceInfo: req.headers["user-agent"],
      ipAddress: req.ip,
    });

    res.cookie(REFRESH_TOKEN_NAME, result.refreshToken, REFRESH_COOKIE_OPTIONS);
    res.status(200).json({
      accessToken: result.accessToken,
      user: result.user,
      orgId: result.organizationId,
      organizationName: organizationName,
    });
  } catch (error) {
    if (error.message === "EMAIL_TAKEN") {
      return res.status(409).json({
        message: "An account or organization with this email already exists! Please login.",
      });
    }
    if (error.message === "SLUG_TAKEN") {
      return res.status(409).json({
        message: "An organization with this name already exists. Please choose another name.",
      });
    }
    return next(error);
  }
}

module.exports = {
  login,
  selectOrg,
  refreshToken,
  logout,
  signup,
};
