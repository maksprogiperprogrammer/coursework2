const path = require("path");
const fs = require("fs");
const sanitizeHtml = require("sanitize-html");
const pool = require("../db/pool");

function safeUnlink(filePath) {
  try { fs.unlinkSync(filePath); } catch (e) {}
}

function publicPathFromUrl(url) {
  const rel = String(url || "").replace(/^\//, "");
  return path.join(__dirname, "..", "..", "public", rel);
}

async function myProfile(req, res) {
  // Профиль текущего пользователя
  const userId = req.session.user.id;
  const conn = await pool.getConnection();
  try {
    const [users] = await conn.query(
      "SELECT id, username, email, display_name, about, avatar_url, role, created_at FROM users WHERE id=?",
      [userId]
    );
    const user = users[0];

    const [postCountRows] = await conn.query("SELECT COUNT(*) AS c FROM posts WHERE author_id=?", [userId]);
    const postsCount = postCountRows[0].c;

    const [comments] = await conn.query(
      `
      SELECT cm.id, cm.body, cm.created_at, p.id AS post_id, p.title AS post_title
      FROM comments cm
      JOIN posts p ON p.id=cm.post_id
      WHERE cm.author_id=?
      ORDER BY cm.created_at DESC
      LIMIT 20
      `,
      [userId]
    );

    res.render("pages/profile/me", { title: "Профиль", profile: user, postsCount, comments });
  } finally {
    conn.release();
  }
}

async function updateProfile(req, res) {
  // Обновление личных данных (имя/описание/аватар)
  const userId = req.session.user.id;
  const { display_name, about, email } = req.body;

  const cleanName = String(display_name || "").trim().slice(0, 80);
  const cleanAbout = sanitizeHtml(String(about || ""), { allowedTags: [], allowedAttributes: {} }).trim().slice(0, 1200);
  const cleanEmail = String(email || "").trim().toLowerCase().slice(0, 120);

  if (!cleanName || !cleanEmail) {
    req.flash("error", "Имя и email обязательны");
    return res.redirect("/profile");
  }

  const conn = await pool.getConnection();
  try {
    const [exists] = await conn.query(
      "SELECT id FROM users WHERE email=? AND id<>? LIMIT 1",
      [cleanEmail, userId]
    );
    if (exists.length) {
      req.flash("error", "Этот email уже занят");
      return res.redirect("/profile");
    }

    // Если загружена новая аватарка — обновляем
    let avatarUrl = null;

    if (req.file) {
      avatarUrl = "/uploads/" + req.file.filename;

      // Удаляем старую
      const [rows] = await conn.query("SELECT avatar_url FROM users WHERE id=?", [userId]);
      if (rows.length && rows[0].avatar_url && rows[0].avatar_url.startsWith("/uploads/")) {
        safeUnlink(publicPathFromUrl(rows[0].avatar_url));
      }
    }

    if (avatarUrl) {
      await conn.query(
        "UPDATE users SET display_name=?, about=?, email=?, avatar_url=? WHERE id=?",
        [cleanName, cleanAbout, cleanEmail, avatarUrl, userId]
      );
    } else {
      await conn.query(
        "UPDATE users SET display_name=?, about=?, email=? WHERE id=?",
        [cleanName, cleanAbout, cleanEmail, userId]
      );
    }

    // Обновляем сессию (чтобы шапка сразу изменилась)
    req.session.user.display_name = cleanName;
    req.session.user.email = cleanEmail;
    if (avatarUrl) req.session.user.avatar_url = avatarUrl;

    req.flash("success", "Профиль обновлён");
    return res.redirect("/profile");
  } finally {
    conn.release();
  }
}

async function userProfile(req, res) {
  // Профиль автора: все его посты
  const userId = Number(req.params.id);
  const page = Math.max(1, Number(req.query.page || 1));
  const limit = 10;
  const offset = (page - 1) * limit;

  const conn = await pool.getConnection();
  try {
    const [users] = await conn.query(
      "SELECT id, username, display_name, about, avatar_url, created_at FROM users WHERE id=? LIMIT 1",
      [userId]
    );
    if (!users.length) return res.status(404).render("pages/404", { title: "Не найдено" });
    const profile = users[0];

    const [countRows] = await conn.query("SELECT COUNT(*) AS c FROM posts WHERE author_id=?", [userId]);
    const total = countRows[0].c;
    const pages = Math.max(1, Math.ceil(total / limit));

    const [posts] = await conn.query(
      `
      SELECT p.id, p.title, p.created_at, p.views,
             c.title AS category_title, s.title AS section_title,
             (SELECT COUNT(*) FROM comments cc WHERE cc.post_id=p.id) AS comments_count
      FROM posts p
      JOIN categories c ON c.id=p.category_id
      JOIN sections s ON s.id=p.section_id
      WHERE p.author_id=?
      ORDER BY p.created_at DESC
      LIMIT ? OFFSET ?
      `,
      [userId, limit, offset]
    );

    res.render("pages/profile/user", { title: profile.display_name, profile, total, posts, page, pages });
  } finally {
    conn.release();
  }
}

module.exports = { myProfile, updateProfile, userProfile };
