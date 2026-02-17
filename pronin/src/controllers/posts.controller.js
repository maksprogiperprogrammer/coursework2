const sanitizeHtml = require("sanitize-html");
const path = require("path");
const fs = require("fs");
const pool = require("../db/pool");

function toPhotoUrl(file) {
  return file ? ("/uploads/posts/" + file.filename) : null;
}

function safeUnlink(filePath) {
  try { fs.unlinkSync(filePath); } catch (e) {}
}

function publicPathFromUrl(url) {
  const rel = String(url || "").replace(/^\//, "");
  return path.join(__dirname, "..", "..", "public", rel);
}


async function renderNew(req, res) {
  // Страница создания поста
  const conn = await pool.getConnection();
  try {
    const [categories] = await conn.query("SELECT id, title FROM categories ORDER BY sort_order, title");
    const [sections] = await conn.query("SELECT id, title, category_id FROM sections ORDER BY sort_order, title");
    res.render("pages/posts/new", { title: "Создать пост", categories, sections });
  } finally {
    conn.release();
  }
}

async function create(req, res) {
  // Создание поста
  const { title, body, category_id, section_id } = req.body;
  if (!title || !body || !category_id || !section_id) {
    req.flash("error", "Заполните все поля");
    return res.redirect("/posts/new");
  }

  const cleanTitle = String(title).trim().slice(0, 180);
  const cleanBody = sanitizeHtml(String(body), { allowedTags: [], allowedAttributes: {} }).trim();

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [r] = await conn.query(
      "INSERT INTO posts (author_id, category_id, section_id, title, body) VALUES (?,?,?,?,?)",
      [req.session.user.id, Number(category_id), Number(section_id), cleanTitle, cleanBody]
    );
    const postId = r.insertId;

    // Фото поста (до 6)
    const files = Array.isArray(req.files) ? req.files : [];
    if (files.length) {
      const values = files
        .slice(0, 6)
        .map((f, i) => [postId, toPhotoUrl(f), i + 1]);

      await conn.query(
        "INSERT INTO post_photos (post_id, url, sort_order) VALUES ?",
        [values]
      );
    }

    await conn.commit();
    req.flash("success", "Пост опубликован");
    return res.redirect(`/posts/${postId}`);
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }
}

async function show(req, res) {
  // Просмотр поста + комментарии
  const postId = Number(req.params.id);

  const conn = await pool.getConnection();
  try {
    await conn.query("UPDATE posts SET views=views+1 WHERE id=?", [postId]);

    const [rows] = await conn.query(
      `
      SELECT
        p.*,
        u.username, u.display_name, u.avatar_url,
        c.title AS category_title, s.title AS section_title,
        ${req.session.user ? "(SELECT 1 FROM favorites f WHERE f.user_id=? AND f.post_id=p.id LIMIT 1) AS is_fav" : "0 AS is_fav"}
      FROM posts p
      JOIN users u ON u.id=p.author_id
      JOIN categories c ON c.id=p.category_id
      JOIN sections s ON s.id=p.section_id
      WHERE p.id=?
      LIMIT 1
      `,
      req.session.user ? [req.session.user.id, postId] : [postId]
    );

    if (!rows.length) return res.status(404).render("pages/404", { title: "Не найдено" });

    const post = rows[0];

    // Фото
    try {
      const [photos] = await conn.query(
        "SELECT id, url, sort_order FROM post_photos WHERE post_id=? ORDER BY sort_order ASC",
        [postId]
      );
      post.photos = photos;
    } catch (e) {
      post.photos = [];
      if (e && e.code !== "ER_NO_SUCH_TABLE") throw e;
    }

    // Первые N комментариев
    const pageSize = 8;
    const [comments] = await conn.query(
      `
      SELECT cm.id, cm.body, cm.created_at,
             u.id AS author_id, u.username, u.display_name, u.avatar_url
      FROM comments cm
      JOIN users u ON u.id=cm.author_id
      WHERE cm.post_id=?
      ORDER BY cm.created_at DESC
      LIMIT ?
      `,
      [postId, pageSize]
    );

    const [countRows] = await conn.query("SELECT COUNT(*) AS c FROM comments WHERE post_id=?", [postId]);
    const totalComments = countRows[0].c;

    res.render("pages/posts/show", {
      title: post.title,
      post,
      comments,
      totalComments,
      pageSize,
    });
  } finally {
    conn.release();
  }
}

async function renderEdit(req, res) {
  // Страница редактирования
  const postId = Number(req.params.id);
  const conn = await pool.getConnection();
  try {
    const [rows] = await conn.query("SELECT * FROM posts WHERE id=? LIMIT 1", [postId]);
    if (!rows.length) return res.status(404).render("pages/404", { title: "Не найдено" });

    const post = rows[0];
    // Текущие фото
    try {
      const [photos] = await conn.query(
        "SELECT id, url, sort_order FROM post_photos WHERE post_id=? ORDER BY sort_order ASC",
        [postId]
      );
      post.photos = photos;
    } catch (e) {
      post.photos = [];
      if (e && e.code !== "ER_NO_SUCH_TABLE") throw e;
    }
    const canEdit = req.session.user && (req.session.user.id === post.author_id || req.session.user.role === "admin");
    if (!canEdit) {
      req.flash("error", "Недостаточно прав");
      return res.redirect(`/posts/${postId}`);
    }

    const [categories] = await conn.query("SELECT id, title FROM categories ORDER BY sort_order, title");
    const [sections] = await conn.query("SELECT id, title, category_id FROM sections ORDER BY sort_order, title");

    res.render("pages/posts/edit", { title: "Редактировать пост", post, categories, sections });
  } finally {
    conn.release();
  }
}

async function update(req, res) {
  // Обновление поста
  const postId = Number(req.params.id);
  const { title, body, category_id, section_id } = req.body;

  const cleanTitle = String(title || "").trim().slice(0, 180);
  const cleanBody = sanitizeHtml(String(body || ""), { allowedTags: [], allowedAttributes: {} }).trim();

  const conn = await pool.getConnection();
  try {
    const [rows] = await conn.query("SELECT author_id FROM posts WHERE id=? LIMIT 1", [postId]);
    if (!rows.length) return res.status(404).render("pages/404", { title: "Не найдено" });

    const canEdit = req.session.user && (req.session.user.id === rows[0].author_id || req.session.user.role === "admin");
    if (!canEdit) {
      req.flash("error", "Недостаточно прав");
      return res.redirect(`/posts/${postId}`);
    }

    await conn.beginTransaction();

    await conn.query(
      "UPDATE posts SET title=?, body=?, category_id=?, section_id=?, updated_at=NOW() WHERE id=?",
      [cleanTitle, cleanBody, Number(category_id), Number(section_id), postId]
    );

    // Если загрузили новые фото — полностью заменяем галерею
    const files = Array.isArray(req.files) ? req.files : [];
    if (files.length) {
      const [old] = await conn.query(
        "SELECT url FROM post_photos WHERE post_id=? ORDER BY sort_order ASC",
        [postId]
      );

      await conn.query("DELETE FROM post_photos WHERE post_id=?", [postId]);

      // Удаляем старые файлы из /public/uploads/posts
      for (const r of old) {
        if (r.url && String(r.url).startsWith("/uploads/posts/")) {
          safeUnlink(publicPathFromUrl(r.url));
        }
      }

      const values = files
        .slice(0, 6)
        .map((f, i) => [postId, toPhotoUrl(f), i + 1]);

      await conn.query(
        "INSERT INTO post_photos (post_id, url, sort_order) VALUES ?",
        [values]
      );
    }

    await conn.commit();

    req.flash("success", "Изменения сохранены");
    return res.redirect(`/posts/${postId}`);
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }
}

async function remove(req, res) {
  // Удаление поста
  const postId = Number(req.params.id);
  const conn = await pool.getConnection();
  try {
    const [rows] = await conn.query("SELECT author_id FROM posts WHERE id=? LIMIT 1", [postId]);
    if (!rows.length) return res.redirect("/");

    const canDelete = req.session.user && (req.session.user.id === rows[0].author_id || req.session.user.role === "admin");
    if (!canDelete) {
      req.flash("error", "Недостаточно прав");
      return res.redirect(`/posts/${postId}`);
    }

    // Снимем список файлов до удаления (в БД удалится каскадом)
    let urls = [];
    try {
      const [ph] = await conn.query("SELECT url FROM post_photos WHERE post_id=?", [postId]);
      urls = ph.map(r => r.url).filter(Boolean);
    } catch (e) {
      if (e && e.code !== "ER_NO_SUCH_TABLE") throw e;
    }

    await conn.query("DELETE FROM posts WHERE id=?", [postId]);

    // Удалим файлы из /public (если были)
    for (const url of urls) {
      if (String(url).startsWith("/uploads/posts/")) {
        safeUnlink(publicPathFromUrl(url));
      }
    }

    req.flash("success", "Пост удалён");
    return res.redirect("/my-posts");
  } finally {
    conn.release();
  }
}

async function addComment(req, res) {
  // Добавление комментария
  const postId = Number(req.params.id);
  const body = String(req.body.body || "").trim();
  if (!body) {
    req.flash("error", "Комментарий пустой");
    return res.redirect(`/posts/${postId}#comments`);
  }

  const cleanBody = sanitizeHtml(body, { allowedTags: [], allowedAttributes: {} }).trim().slice(0, 2000);

  const conn = await pool.getConnection();
  try {
    await conn.query(
      "INSERT INTO comments (post_id, author_id, body) VALUES (?,?,?)",
      [postId, req.session.user.id, cleanBody]
    );
    req.flash("success", "Комментарий добавлен");
    return res.redirect(`/posts/${postId}#comments`);
  } finally {
    conn.release();
  }
}

async function apiComments(req, res) {
  // API: комментарии по страницам (AJAX)
  const postId = Number(req.params.id);
  const page = Math.max(1, Number(req.query.page || 1));
  const pageSize = Math.min(20, Math.max(1, Number(req.query.pageSize || 8)));
  const offset = (page - 1) * pageSize;

  const conn = await pool.getConnection();
  try {
    const [rows] = await conn.query(
      `
      SELECT cm.id, cm.body, cm.created_at,
             u.id AS author_id, u.username, u.display_name, u.avatar_url
      FROM comments cm
      JOIN users u ON u.id=cm.author_id
      WHERE cm.post_id=?
      ORDER BY cm.created_at DESC
      LIMIT ? OFFSET ?
      `,
      [postId, pageSize, offset]
    );
    res.json({ ok: true, items: rows });
  } finally {
    conn.release();
  }
}

async function myPosts(req, res) {
  // Мои посты + счетчик
  const page = Math.max(1, Number(req.query.page || 1));
  const limit = 10;
  const offset = (page - 1) * limit;

  const conn = await pool.getConnection();
  try {
    const [countRows] = await conn.query(
      "SELECT COUNT(*) AS c FROM posts WHERE author_id=?",
      [req.session.user.id]
    );
    const total = countRows[0].c;
    const pages = Math.max(1, Math.ceil(total / limit));

    const [rows] = await conn.query(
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
      [req.session.user.id, limit, offset]
    );

    res.render("pages/posts/my", {
      title: "Мои посты",
      posts: rows,
      total,
      page,
      pages,
    });
  } finally {
    conn.release();
  }
}

module.exports = {
  renderNew,
  create,
  show,
  renderEdit,
  update,
  remove,
  addComment,
  apiComments,
  myPosts,
};
