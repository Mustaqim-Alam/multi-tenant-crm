const AppError = require("../utils/AppError");
const invitationService = require("../modules/Auth/invitation.service");
const { setRefreshCookie } = require("../config/cookies");

async function sendInvitation(req, res, next) {
  try {
    const { email, roleId } = req.body ?? {};
    if (!email || !roleId) {
      throw new AppError("Email and roleId are required", 400);
    }

    const result = await invitationService.sendInvite({
      email,
      roleId,
      orgId: req.user.orgId,
      userId: req.user.userId,
    });

    return res.status(201).json(result);
  } catch (error) {
    return next(error);
  }
}

async function verifyInvitation(req, res, next) {
  try {
    const { token } = req.body ?? {};
    if (!token || typeof token !== "string") {
      throw new AppError("Token is required", 400);
    }

    const result = await invitationService.verifyInvite({ token });
    return res.status(200).json(result);
  } catch (error) {
    return next(error);
  }
}

async function acceptAsNewUser(req, res, next) {
  try {
    const { token, firstName, lastName, password } = req.body ?? {};
    if (!token || typeof token !== "string" || !firstName?.trim()) {
      throw new AppError("Token, firstName and password are required", 400);
    }

    if (typeof password !== "string" || password.length < 8) {
      throw new AppError(
        "Password must be a string and at least 8 characters long",
        400,
      );
    }

    const result = await invitationService.acceptAsNewUser({
      token,
      firstName: firstName.trim(),
      lastName: lastName?.trim() || null, // optional, same as signup
      password,
      ipAddress: req.ip,
      deviceInfo: req.headers["user-agent"],
    });

    setRefreshCookie(res, result.refreshToken);

    return res.status(201).json({
      accessToken: result.accessToken,
      orgId: result.organizationId,
      user: result.user,
    });
  } catch (error) {
    return next(error);
  }
}

async function acceptAsExistingUser(req, res, next) {
  try {
    const { token } = req.body ?? {};
    if (!token || typeof token !== "string") {
      throw new AppError("Token is required", 400);
    }

    const result = await invitationService.acceptAsExistingUser({
      token,
      userId: req.user.userId,
      ipAddress: req.ip,
      deviceInfo: req.headers["user-agent"],
    });

    setRefreshCookie(res, result.refreshToken);

    return res.status(200).json({
      accessToken: result.accessToken,
      orgId: result.organizationId,
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  sendInvitation,
  verifyInvitation,
  acceptAsNewUser,
  acceptAsExistingUser,
};
