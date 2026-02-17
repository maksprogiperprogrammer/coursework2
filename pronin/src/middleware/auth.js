function requireAuth(req, res, next) {
  if (!req.session.user) {
    req.flash("error", "Нужна авторизация");
    return res.redirect("/login");
  }
  return next();
}

function requireAdmin(req, res, next) {
  if (!req.session.user || req.session.user.role !== "admin") {
    req.flash("error", "Недостаточно прав");
    return res.redirect("/");
  }
  return next();
}

module.exports = { requireAuth, requireAdmin };
