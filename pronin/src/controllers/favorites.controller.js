const pool = require("../db/pool");

async function toggle(req, res) {
  // AJAX: добавить/убрать из избранного
  const postId = Number(req.params.postId);
  const userId = req.session.user.id;

  const conn = await pool.getConnection();
  try {
    const [rows] = await conn.query(
      "SELECT 1 FROM favorites WHERE user_id=? AND post_id=? LIMIT 1",
      [userId, postId]
    );

    if (rows.length) {
      await conn.query("DELETE FROM favorites WHERE user_id=? AND post_id=?", [userId, postId]);
      return res.json({ ok: true, isFav: false });
    }

    await conn.query("INSERT INTO favorites (user_id, post_id) VALUES (?,?)", [userId, postId]);
    return res.json({ ok: true, isFav: true });
  } finally {
    conn.release();
  }
}

async function list(req, res) {
  // Список сохраненных постов + фильтры
  const q = req.query.q || "";
  const category = req.query.category || "";
  const section = req.query.section || "";
  const page = Math.max(1, Number(req.query.page || 1));
  const limit = 10;
  const offset = (page - 1) * limit;

  const where = ["f.user_id=?"];
  const params = [req.session.user.id];

  if (q && String(q).trim()) {
    const term = String(q).trim();
    where.push("(p.title LIKE ? OR p.body LIKE ?)");
    params.push(`%${term}%`, `%${term}%`);
  }
  if (category) {
    where.push("p.category_id=?");
    params.push(Number(category));
  }
  if (section) {
    where.push("p.section_id=?");
    params.push(Number(section));
  }

  const conn = await pool.getConnection();
  try {
    const [cats] = await conn.query("SELECT id, title FROM categories ORDER BY sort_order, title");
    const [secs] = await conn.query("SELECT id, title, category_id FROM sections ORDER BY sort_order, title");

    const [countRows] = await conn.query(
      `SELECT COUNT(*) AS c
       FROM favorites f
       JOIN posts p ON p.id=f.post_id
       WHERE ${where.join(" AND ")}`,
      params
    );
    const total = countRows[0].c;
    const pages = Math.max(1, Math.ceil(total / limit));

    const [rows] = await conn.query(
      `
      SELECT p.id, p.title, p.created_at, p.views,
             u.id AS author_id, u.display_name, u.username, u.avatar_url,
             c.title AS category_title,
             s.title AS section_title,
             (SELECT COUNT(*) FROM comments cc WHERE cc.post_id=p.id) AS comments_count,
             1 AS is_fav
      FROM favorites f
      JOIN posts p ON p.id=f.post_id
      JOIN users u ON u.id=p.author_id
      JOIN categories c ON c.id=p.category_id
      JOIN sections s ON s.id=p.section_id
      WHERE ${where.join(" AND ")}
      ORDER BY f.created_at DESC
      LIMIT ? OFFSET ?
      `,
      [...params, limit, offset]
    );

    res.render("pages/favorites", {
      title: "Сохраненные",
      categories: cats,
      sections: secs,
      posts: rows,
      page,
      pages,
      total,
      filters: { q, category, section },
    });
  } finally {
    conn.release();
  }
}

module.exports = { toggle, list };
