const router = require("express").Router();
const multer = require("multer");
const path = require("path");
const { requireAuth } = require("../middleware/auth");
const c = require("../controllers/profile.controller");

const uploadDir = path.join(__dirname, "..", "..", "public", "uploads");

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname || "").toLowerCase();
    const safeExt = [".png", ".jpg", ".jpeg", ".webp"].includes(ext) ? ext : ".png";
    cb(null, `avatar_${Date.now()}_${Math.random().toString(16).slice(2)}${safeExt}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 2 * 1024 * 1024 }, // 2MB
  fileFilter: (req, file, cb) => {
    if (!file.mimetype.startsWith("image/")) return cb(new Error("Только изображения"));
    cb(null, true);
  },
});

router.get("/profile", requireAuth, c.myProfile);
router.post(
  "/profile",
  requireAuth,
  (req, res, next) => {
    upload.single("avatar")(req, res, (err) => {
      if (err) {
        req.flash("error", err.message || "Ошибка загрузки файла");
        return res.redirect("/profile");
      }
      next();
    });
  },
  c.updateProfile
);

router.get("/users/:id", c.userProfile);

module.exports = router;
