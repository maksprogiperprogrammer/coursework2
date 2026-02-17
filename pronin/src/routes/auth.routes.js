const router = require("express").Router();
const c = require("../controllers/auth.controller");

router.get("/login", c.renderLogin);
router.post("/login", c.postLogin);

router.get("/register", c.renderRegister);
router.post("/register", c.postRegister);

router.post("/logout", c.logout);

module.exports = router;
