const router = require("express").Router();
const { requireAdmin } = require("../middleware/auth");
const c = require("../controllers/admin.controller");

router.get("/admin", requireAdmin, c.dashboard);

router.get("/admin/users", requireAdmin, c.listUsers);
router.post("/admin/users/:id/delete", requireAdmin, c.deleteUser);

router.get("/admin/posts", requireAdmin, c.listPosts);
router.post("/admin/posts/:id/delete", requireAdmin, c.deletePost);

router.get("/admin/categories", requireAdmin, c.listCategories);
router.get('/admin/sections', requireAdmin, c.listSections);


router.post("/admin/categories", requireAdmin, c.createCategory);
router.post("/admin/categories/:id/update", requireAdmin, c.updateCategory);
router.post("/admin/categories/:id/delete", requireAdmin, c.deleteCategory);

router.post("/admin/sections", requireAdmin, c.createSection);
router.post("/admin/sections/:id/update", requireAdmin, c.updateSection);
router.post("/admin/sections/:id/delete", requireAdmin, c.deleteSection);

module.exports = router;
