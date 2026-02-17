const router = require("express").Router();
const multer = require("multer");
const path = require("path");
const c = require("../controllers/posts.controller");

const postsUploadDir = path.join(__dirname, "..", "..", "public", "uploads", "posts");

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, postsUploadDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname || "").toLowerCase();
    const safeExt = [".png", ".jpg", ".jpeg", ".webp"].includes(ext) ? ext : ".png";
    cb(null, `post_${Date.now()}_${Math.random().toString(16).slice(2)}${safeExt}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 4 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (!file.mimetype.startsWith("image/")) return cb(new Error("Только изображения"));
    cb(null, true);
  },
});
const { requireAuth } = require("../middleware/auth");

router.get("/posts/new", requireAuth, c.renderNew);
router.post(
  "/posts",
  requireAuth,
  (req, res, next) => {
    upload.array("photos", 6)(req, res, (err) => {
      if (err) {
        req.flash("error", err.message || "Ошибка загрузки файлов");
        return res.redirect("/posts/new");
      }
      next();
    });
  },
  c.create
);

router.get("/posts/:id", c.show);

router.get("/posts/:id/edit", requireAuth, c.renderEdit);
router.put(
  "/posts/:id",
  requireAuth,
  (req, res, next) => {
    upload.array("photos", 6)(req, res, (err) => {
      if (err) {
        req.flash("error", err.message || "Ошибка загрузки файлов");
        return res.redirect(`/posts/${req.params.id}/edit`);
      }
      next();
    });
  },
  c.update
);
router.delete("/posts/:id", requireAuth, c.remove);

router.post("/posts/:id/comments", requireAuth, c.addComment);
router.get("/api/posts/:id/comments", c.apiComments);

router.get("/my-posts", requireAuth, c.myPosts);

module.exports = router;
