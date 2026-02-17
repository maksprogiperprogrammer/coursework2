const pool = require("../db/pool");
const sanitizeHtml = require("sanitize-html");

function slugify(s) {
  return String(s || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9а-яё\s-]/gi, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 140);
}

async function dashboard(req, res) {
  // Админ-дашборд: быстрые цифры
  const conn = await pool.getConnection();
  try {
    const [[u]] = await conn.query("SELECT COUNT(*) AS c FROM users");
    const [[p]] = await conn.query("SELECT COUNT(*) AS c FROM posts");
    const [[cm]] = await conn.query("SELECT COUNT(*) AS c FROM comments");
    const [[fv]] = await conn.query("SELECT COUNT(*) AS c FROM favorites");
    const [[cat]] = await conn.query("SELECT COUNT(*) AS c FROM categories");
    const [[sec]] = await conn.query("SELECT COUNT(*) AS c FROM sections");

    res.render("pages/admin/dashboard", {
      title: "Админка",
      stats: { users: u.c, posts: p.c, comments: cm.c, favorites: fv.c, categories: cat.c, sections: sec.c },
    });
  } finally {
    conn.release();
  }
}

async function listUsers(req, res) {
  // Пользователи: поиск + пагинация
  const q = String(req.query.q || "").trim();
  const page = Math.max(1, Number(req.query.page || 1));
  const limit = 15;
  const offset = (page - 1) * limit;

  const where = [];
  const params = [];
  if (q) {
    where.push("(username LIKE ? OR email LIKE ? OR display_name LIKE ?)");
    params.push(`%${q}%`, `%${q}%`, `%${q}%`);
  }

  const conn = await pool.getConnection();
  try {
    const [[countRow]] = await conn.query(
      `SELECT COUNT(*) AS c FROM users ${where.length ? "WHERE " + where.join(" AND ") : ""}`,
      params
    );
    const total = countRow.c;
    const pages = Math.max(1, Math.ceil(total / limit));

    const [rows] = await conn.query(
      `
      SELECT id, username, email, display_name, role, created_at,
        (SELECT COUNT(*) FROM posts p WHERE p.author_id=users.id) AS posts_count
      FROM users
      ${where.length ? "WHERE " + where.join(" AND ") : ""}
      ORDER BY created_at DESC
      LIMIT ? OFFSET ?
      `,
      [...params, limit, offset]
    );

    res.render("pages/admin/users", { title: "Пользователи", users: rows, q, page, pages, total });
  } finally {
    conn.release();
  }
}

async function deleteUser(req, res) {
  // Удаление пользователя (каскадно удалятся посты/комменты/избранное)
  const id = Number(req.params.id);

  if (id === req.session.user.id) {
    req.flash("error", "Нельзя удалить самого себя");
    return res.redirect("/admin/users");
  }

  const conn = await pool.getConnection();
  try {
    await conn.query("DELETE FROM users WHERE id=?", [id]);
    req.flash("success", "Пользователь удалён");
    return res.redirect("/admin/users");
  } finally {
    conn.release();
  }
}

async function listPosts(req, res) {
  // Посты: поиск/фильтры/пагинация
  const q = String(req.query.q || "").trim();
  const category = req.query.category || "";
  const section = req.query.section || "";
  const page = Math.max(1, Number(req.query.page || 1));
  const limit = 15;
  const offset = (page - 1) * limit;

  const where = [];
  const params = [];
  if (q) {
    where.push("(p.title LIKE ? OR p.body LIKE ?)");
    params.push(`%${q}%`, `%${q}%`);
  }
  if (category) { where.push("p.category_id=?"); params.push(Number(category)); }
  if (section) { where.push("p.section_id=?"); params.push(Number(section)); }

  const conn = await pool.getConnection();
  try {
    const [cats] = await conn.query("SELECT id, title FROM categories ORDER BY sort_order, title");
    const [secs] = await conn.query("SELECT id, title, category_id FROM sections ORDER BY sort_order, title");

    const [[countRow]] = await conn.query(
      `SELECT COUNT(*) AS c FROM posts p ${where.length ? "WHERE " + where.join(" AND ") : ""}`,
      params
    );
    const total = countRow.c;
    const pages = Math.max(1, Math.ceil(total / limit));

    const [rows] = await conn.query(
      `
      SELECT p.id, p.title, p.created_at, p.views,
             u.display_name, u.username,
             c.title AS category_title, s.title AS section_title,
             (SELECT COUNT(*) FROM comments cc WHERE cc.post_id=p.id) AS comments_count
      FROM posts p
      JOIN users u ON u.id=p.author_id
      JOIN categories c ON c.id=p.category_id
      JOIN sections s ON s.id=p.section_id
      ${where.length ? "WHERE " + where.join(" AND ") : ""}
      ORDER BY p.created_at DESC
      LIMIT ? OFFSET ?
      `,
      [...params, limit, offset]
    );

    res.render("pages/admin/posts", { title: "Посты", posts: rows, categories: cats, sections: secs, q, category, section, page, pages, total });
  } finally {
    conn.release();
  }
}

async function deletePost(req, res) {
  // Удаление поста
  const id = Number(req.params.id);
  const conn = await pool.getConnection();
  try {
    await conn.query("DELETE FROM posts WHERE id=?", [id]);
    req.flash("success", "Пост удалён");
    return res.redirect("/admin/posts");
  } finally {
    conn.release();
  }
}

async function listCategories(req, res) {
  // Категории + разделы
  const conn = await pool.getConnection();
  try {
    const [cats] = await conn.query("SELECT id, title, slug, sort_order FROM categories ORDER BY sort_order, title");
    const [secs] = await conn.query(
      "SELECT id, category_id, title, slug, description, sort_order FROM sections ORDER BY category_id, sort_order, title"
    );
    res.render("pages/admin/categories", { title: "Категории и разделы", categories: cats, sections: secs });
  } finally {
    conn.release();
  }
}

async function createCategory(req, res) {
  // Создание категории
  const title = String(req.body.title || "").trim().slice(0, 120);
  const sort_order = Number(req.body.sort_order || 1);
  const slug = slugify(req.body.slug || title);

  if (!title) {
    req.flash("error", "Название категории обязательно");
    return res.redirect("/admin/categories");
  }

  const conn = await pool.getConnection();
  try {
    await conn.query("INSERT INTO categories (title, slug, sort_order) VALUES (?,?,?)", [title, slug, sort_order]);
    req.flash("success", "Категория добавлена");
    return res.redirect("/admin/categories");
  } finally {
    conn.release();
  }
}

async function updateCategory(req, res) {
  // Редактирование категории
  const id = Number(req.params.id);
  const title = String(req.body.title || "").trim().slice(0, 120);
  const sort_order = Number(req.body.sort_order || 1);
  const slug = slugify(req.body.slug || title);

  if (!title) {
    req.flash("error", "Название категории обязательно");
    return res.redirect("/admin/categories");
  }

  const conn = await pool.getConnection();
  try {
    await conn.query("UPDATE categories SET title=?, slug=?, sort_order=? WHERE id=?", [title, slug, sort_order, id]);
    req.flash("success", "Категория обновлена");
    return res.redirect("/admin/categories");
  } finally {
    conn.release();
  }
}

async function deleteCategory(req, res) {
  // Удаление категории (удалит разделы каскадно)
  const id = Number(req.params.id);
  const conn = await pool.getConnection();
  try {
    await conn.query("DELETE FROM categories WHERE id=?", [id]);
    req.flash("success", "Категория удалена");
    return res.redirect("/admin/categories");
  } finally {
    conn.release();
  }
}

async function listSections(req, res) {
	// Разделы (отдельная страница)
	const conn = await pool.getConnection()
	try {
		const [cats] = await conn.query(
			'SELECT id, title, slug, sort_order FROM categories ORDER BY sort_order, title',
		)
		const [secs] = await conn.query(
			'SELECT id, category_id, title, slug, description, sort_order FROM sections ORDER BY category_id, sort_order, title',
		)

		res.render('pages/admin/sections', {
			title: 'Разделы',
			categories: cats,
			sections: secs,
		})
	} finally {
		conn.release()
	}
}

async function createSection(req, res) {
	// Создание раздела
	const category_id = Number(req.body.category_id)
	const title = String(req.body.title || '')
		.trim()
		.slice(0, 120)
	const description = sanitizeHtml(String(req.body.description || ''), {
		allowedTags: [],
		allowedAttributes: {},
	})
		.trim()
		.slice(0, 255)
	const sort_order = Number(req.body.sort_order || 1)
	const slug = slugify(req.body.slug || title)

	if (!category_id || !title) {
		req.flash('error', 'Категория и название раздела обязательны')
		return res.redirect('/admin/sections')
	}

	const conn = await pool.getConnection()
	try {
		await conn.query(
			'INSERT INTO sections (category_id, title, slug, description, sort_order) VALUES (?,?,?,?,?)',
			[category_id, title, slug, description || null, sort_order],
		)
		req.flash('success', 'Раздел добавлен')
		return res.redirect('/admin/sections')
	} finally {
		conn.release()
	}
}

async function updateSection(req, res) {
	// Редактирование раздела
	const id = Number(req.params.id)
	const category_id = Number(req.body.category_id)
	const title = String(req.body.title || '')
		.trim()
		.slice(0, 120)
	const description = sanitizeHtml(String(req.body.description || ''), {
		allowedTags: [],
		allowedAttributes: {},
	})
		.trim()
		.slice(0, 255)
	const sort_order = Number(req.body.sort_order || 1)
	const slug = slugify(req.body.slug || title)

	if (!category_id || !title) {
		req.flash('error', 'Категория и название раздела обязательны')
		return res.redirect('/admin/sections')
	}

	const conn = await pool.getConnection()
	try {
		await conn.query(
			'UPDATE sections SET category_id=?, title=?, slug=?, description=?, sort_order=? WHERE id=?',
			[category_id, title, slug, description || null, sort_order, id],
		)
		req.flash('success', 'Раздел обновлён')
		return res.redirect('/admin/sections')
	} finally {
		conn.release()
	}
}

async function deleteSection(req, res) {
	// Удаление раздела
	const id = Number(req.params.id)
	const conn = await pool.getConnection()
	try {
		await conn.query('DELETE FROM sections WHERE id=?', [id])
		req.flash('success', 'Раздел удалён')
		return res.redirect('/admin/sections')
	} finally {
		conn.release()
	}
}

module.exports = {
  dashboard,
  listUsers,
  deleteUser,
  listPosts,
  deletePost,
  listCategories,
  listSections,
  createCategory,
  updateCategory,
  deleteCategory,
  createSection,
  updateSection,
  deleteSection,
};
