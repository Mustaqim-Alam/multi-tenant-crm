const authService = require("../modules/Auth/auth.service");
const signUpService = require("../modules/Auth/signup.service");
const {
  REFRESH_TOKEN_COOKIE,
  setRefreshCookie,
  clearRefreshCookie,
} = require("../config/cookies");

// Login the user and return access token + HTTP-only refresh token cookie
async function login(req, res, next) {
  try {
    const { email, password } = req.body ?? {};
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

    // If the user has multiple memberships, return the list of organizations for selection.
    // The client sends preAuthToken back to /select-org with the chosen orgId.
    if (result.requireOrgSelection) {
      return res.status(200).json({
        requireOrgSelection: true,
        organizations: result.organizations,
        preAuthToken: result.preAuthToken,
      });
    }

    // Set the refresh token in a secure, HTTP-only cookie
    setRefreshCookie(res, result.refreshToken);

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
    const { preAuthToken, orgId } = req.body ?? {};
    if (!preAuthToken || !orgId) {
      return res
        .status(400)
        .json({ message: "preAuthToken and orgId are required" });
    }

    const result = await authService.selectOrganization({
      preAuthToken,
      organizationId: orgId,
      deviceInfo: req.headers["user-agent"],
      ipAddress: req.ip,
    });

    setRefreshCookie(res, result.refreshToken);

    return res.status(200).json({
      accessToken: result.accessToken,
      organizationId: result.organizationId,
    });
  } catch (error) {
    if (error.message === "INVALID_PREAUTH_TOKEN") {
      return res
        .status(401)
        .json({ message: "Login session expired, please login again" });
    }
    if (error.message === "USER_NOT_MEMBER_OF_ORGANIZATION") {
      return res
        .status(403)
        .json({ message: "User is not a member of the organization" });
    }
    return next(error);
  }
}

// Exchange the refresh token cookie for a new access token and a new (rotated) refresh token
async function refreshToken(req, res, next) {
  try {
    const rawRefreshToken = req.cookies?.[REFRESH_TOKEN_COOKIE];
    if (!rawRefreshToken) {
      return res.status(401).json({ message: "Refresh token not found" });
    }

    const result = await authService.refreshAccessToken({
      rawRefreshToken,
      deviceInfo: req.headers["user-agent"],
      ipAddress: req.ip,
    });

    setRefreshCookie(res, result.refreshToken);

    return res.status(200).json({
      accessToken: result.accessToken,
      organizationId: result.organizationId,
    });
  } catch (error) {
    if (error.message === "INVALID_REFRESH_TOKEN") {
      clearRefreshCookie(res);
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
    const rawRefreshToken = req.cookies?.[REFRESH_TOKEN_COOKIE];

    if (rawRefreshToken) {
      await authService.logout({ rawRefreshToken });
    }

    clearRefreshCookie(res);
    return res.status(200).json({ message: "Logged out successfully" });
  } catch (error) {
    return next(error);
  }
}

async function signup(req, res, next) {
  try {
    const { firstName, lastName, email, password, organizationName } =
      req.body ?? {};

    if (!firstName || !email || !password || !organizationName) {
      return res.status(400).json({
        message: "firstName, email, password and organizationName are required",
      });
    }

    if (typeof password !== "string" || password.length < 8) {
      return res
        .status(400)
        .json({ message: "Password must be at least 8 characters" });
    }

    const result = await signUpService.registerOrganization({
      firstName,
      lastName,
      email,
      password,
      organizationName,
      deviceInfo: req.headers["user-agent"],
      ipAddress: req.ip,
    });

    setRefreshCookie(res, result.refreshToken);
    return res.status(201).json({
      accessToken: result.accessToken,
      user: result.user,
      orgId: result.organizationId,
      organizationName,
    });
  } catch (error) {
    if (error.message === "EMAIL_TAKEN") {
      return res.status(409).json({
        message:
          "An account or organization with this email already exists! Please login.",
      });
    }
    if (error.message === "SLUG_TAKEN") {
      return res.status(409).json({
        message:
          "An organization with this name already exists. Please choose another name.",
      });
    }
    return next(error);
  }
}

async function me(req, res, next) {
  try {
    const data = await authService.getMe(req.user);
    return res.status(200).json(data);
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  login,
  selectOrg,
  refreshToken,
  logout,
  signup,
  me,
};
