const router = require("express").Router();
const { requireAuth } = require("../middleware/auth");
const c = require("../controllers/favorites.controller");

router.get("/favorites", requireAuth, c.list);
router.post("/api/favorites/:postId/toggle", requireAuth, c.toggle);

module.exports = router;
