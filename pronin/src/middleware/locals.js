module.exports = function locals(req, res, next) {
  res.locals.user = req.session.user || null;
  res.locals.flash = {
    error: req.flash("error"),
    success: req.flash("success"),
    info: req.flash("info"),
  };
  res.locals.query = req.query || {};
  next();
};
