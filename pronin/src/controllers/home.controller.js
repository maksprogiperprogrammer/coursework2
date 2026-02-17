const pool = require("../db/pool");

function buildWhere({ q, category, section }) {
  const where = [];
  const params = [];

  // Поиск по заголовку и тексту
  if (q && String(q).trim()) {
    const term = String(q).trim();
    where.push("(MATCH(p.title, p.body) AGAINST (? IN BOOLEAN MODE) OR p.title LIKE ? OR p.body LIKE ?)");
    const boolean = term
      .split(/\s+/)
      .filter(Boolean)
      .map((t) => `+${t}*`)
      .join(" ");
    params.push(boolean, `%${term}%`, `%${term}%`);
  }

  if (category) {
    where.push("p.category_id=?");
    params.push(Number(category));
  }
  if (section) {
    where.push("p.section_id=?");
    params.push(Number(section));
  }

  return { whereSql: where.length ? "WHERE " + where.join(" AND ") : "", params };
}

async function home(req, res) {
  // Главная: поиск + фильтры + список постов
  const q = req.query.q || "";
  const category = req.query.category || "";
  const section = req.query.section || "";
  const page = Math.max(1, Number(req.query.page || 1));
  const limit = 10;
  const offset = (page - 1) * limit;

  const conn = await pool.getConnection();
  try {
    const [cats] = await conn.query(
      "SELECT id, title, slug FROM categories ORDER BY sort_order, title"
    );

    const [secs] = await conn.query(
      "SELECT s.id, s.title, s.slug, s.category_id FROM sections s ORDER BY s.sort_order, s.title"
    );

    const { whereSql, params } = buildWhere({ q, category, section });

    const [countRows] = await conn.query(
      `SELECT COUNT(*) AS c FROM posts p ${whereSql}`,
      params
    );
    const total = countRows[0].c;
    const pages = Math.max(1, Math.ceil(total / limit));

    const [rows] = await conn.query(
      `
      SELECT
        p.id, p.title, p.created_at, p.views,
        u.id AS author_id, u.display_name, u.username, u.avatar_url,
        c.title AS category_title,
        s.title AS section_title,
        (SELECT COUNT(*) FROM comments cc WHERE cc.post_id=p.id) AS comments_count,
        ${req.session.user ? "(SELECT 1 FROM favorites f WHERE f.user_id=? AND f.post_id=p.id LIMIT 1) AS is_fav" : "0 AS is_fav"}
      FROM posts p
      JOIN users u ON u.id=p.author_id
      JOIN categories c ON c.id=p.category_id
      JOIN sections s ON s.id=p.section_id
      ${whereSql}
      ORDER BY p.is_pinned DESC, p.created_at DESC
      LIMIT ? OFFSET ?
      `,
      req.session.user ? [req.session.user.id, ...params, limit, offset] : [...params, limit, offset]
    );

    res.render("pages/home", {
      title: "Форум про игры",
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

module.exports = { home };
