const jwt = require("jsonwebtoken");
const User = require("../models/User");
const asyncHandler = require("../utils/asyncHandler");
const httpError = require("../utils/httpError");

const protect = asyncHandler(async (req, res, next) => {
  const bearer = req.headers.authorization?.startsWith("Bearer ")
    ? req.headers.authorization.split(" ")[1]
    : null;
  const token = bearer || req.cookies.df_token;

  if (!token) throw httpError(401, "Authentication required");

  const decoded = jwt.verify(token, process.env.JWT_SECRET || "development-secret");
  const user = await User.findById(decoded.id);
  if (!user) throw httpError(401, "Invalid token");

  req.user = user;
  next();
});

module.exports = protect;
