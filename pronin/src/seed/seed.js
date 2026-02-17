const bcrypt = require("bcryptjs");
const pool = require("../db/pool");
const data = require("./seedData");

async function run() {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    // Очистка
    await conn.query("DELETE FROM favorites");
    await conn.query("DELETE FROM comments");
    await conn.query("DELETE FROM posts");
    await conn.query("DELETE FROM sections");
    await conn.query("DELETE FROM categories");
    await conn.query("DELETE FROM users");

    // Пользователи
    const users = [
      { username: "admin", email: "admin@example.com", display_name: "Админ", role: "admin", password: "admin12345" },
      { username: "alice", email: "alice@example.com", display_name: "Alice", role: "user", password: "alice12345" },
      { username: "bob", email: "bob@example.com", display_name: "Bob", role: "user", password: "bob12345" },
    ];

    const userIds = {};
    for (const u of users) {
      const hash = await bcrypt.hash(u.password, 10);
      const [r] = await conn.query(
        "INSERT INTO users (username,email,password_hash,display_name,role,about) VALUES (?,?,?,?,?,?)",
        [u.username, u.email, hash, u.display_name, u.role, "Люблю обсуждать игры и делиться впечатлениями."]
      );
      userIds[u.username] = r.insertId;
    }

    // Категории/разделы
    const catIds = {};
    const secIds = {};
    for (const cat of data.categories) {
      const [rCat] = await conn.query(
        "INSERT INTO categories (title, slug, sort_order) VALUES (?,?,?)",
        [cat.title, cat.slug, data.categories.indexOf(cat) + 1]
      );
      catIds[cat.slug] = rCat.insertId;

      for (const sec of cat.sections) {
        const [rSec] = await conn.query(
          "INSERT INTO sections (category_id, title, slug, description, sort_order) VALUES (?,?,?,?,?)",
          [rCat.insertId, sec.title, sec.slug, sec.description, cat.sections.indexOf(sec) + 1]
        );
        secIds[`${cat.slug}/${sec.slug}`] = rSec.insertId;
      }
    }

    // Посты
    const postIds = [];
    for (const p of data.demoPosts) {
      const author = Math.random() < 0.34 ? userIds.alice : (Math.random() < 0.5 ? userIds.bob : userIds.admin);
      const category_id = catIds[p.categorySlug];
      const section_id = secIds[`${p.categorySlug}/${p.sectionSlug}`];

      const [rPost] = await conn.query(
        "INSERT INTO posts (author_id, category_id, section_id, title, body, views, is_pinned) VALUES (?,?,?,?,?,?,?)",
        [author, category_id, section_id, p.title, p.body, Math.floor(Math.random()*300), Math.random() < 0.15 ? 1 : 0]
      );
      postIds.push(rPost.insertId);
    }

    // Комментарии
    for (const postId of postIds) {
      const count = 2 + Math.floor(Math.random() * 5);
      for (let i = 0; i < count; i++) {
        const author = Math.random() < 0.5 ? userIds.alice : userIds.bob;
        const body = data.demoComments[Math.floor(Math.random() * data.demoComments.length)];
        await conn.query(
          "INSERT INTO comments (post_id, author_id, body) VALUES (?,?,?)",
          [postId, author, body]
        );
      }
    }

    // Избранное
    if (postIds[0]) await conn.query("INSERT INTO favorites (user_id, post_id) VALUES (?,?)", [userIds.alice, postIds[0]]);
    if (postIds[1]) await conn.query("INSERT INTO favorites (user_id, post_id) VALUES (?,?)", [userIds.alice, postIds[1]]);
    if (postIds[2]) await conn.query("INSERT INTO favorites (user_id, post_id) VALUES (?,?)", [userIds.bob, postIds[2]]);

    await conn.commit();
    console.log("✅ Seed выполнен");
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }
}

module.exports = { run };

if (require.main === module) {
  run().catch((e) => {
    console.error("❌ Ошибка seed:", e);
    process.exit(1);
  });
}
