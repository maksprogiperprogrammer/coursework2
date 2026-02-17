const bcrypt = require("bcryptjs");
const pool = require("../db/pool");

function renderLogin(req, res) {
  res.render("pages/auth/login", { title: "Вход" });
}

function renderRegister(req, res) {
  res.render("pages/auth/register", { title: "Регистрация" });
}

async function postRegister(req, res) {
  // Регистрация
  const { username, email, password, display_name } = req.body;

  if (!username || !email || !password || !display_name) {
    req.flash("error", "Заполните все поля");
    return res.redirect("/register");
  }
  if (String(password).length < 8) {
    req.flash("error", "Пароль должен быть минимум 8 символов");
    return res.redirect("/register");
  }

  const conn = await pool.getConnection();
  try {
    const [exists] = await conn.query(
      "SELECT id FROM users WHERE username=? OR email=? LIMIT 1",
      [username.trim(), email.trim().toLowerCase()]
    );
    if (exists.length) {
      req.flash("error", "Пользователь с таким логином или email уже существует");
      return res.redirect("/register");
    }

    const password_hash = await bcrypt.hash(password, 10);
    const [r] = await conn.query(
      "INSERT INTO users (username,email,password_hash,display_name) VALUES (?,?,?,?)",
      [username.trim(), email.trim().toLowerCase(), password_hash, display_name.trim()]
    );

    const [rows] = await conn.query(
      "SELECT id, username, email, display_name, avatar_url, role FROM users WHERE id=?",
      [r.insertId]
    );

    // Автологин после регистрации
    req.session.user = rows[0];
    req.flash("success", "Аккаунт создан 🎮");
    return res.redirect("/");
  } finally {
    conn.release();
  }
}

async function postLogin(req, res) {
  // Вход
  const { login, password } = req.body;
  if (!login || !password) {
    req.flash("error", "Введите логин/email и пароль");
    return res.redirect("/login");
  }

  const conn = await pool.getConnection();
  try {
    const [rows] = await conn.query(
      "SELECT id, username, email, display_name, avatar_url, role, password_hash FROM users WHERE username=? OR email=? LIMIT 1",
      [login.trim(), login.trim().toLowerCase()]
    );

    if (!rows.length) {
      req.flash("error", "Неверные данные");
      return res.redirect("/login");
    }

    const user = rows[0];
    const ok = await bcrypt.compare(password, user.password_hash);
    if (!ok) {
      req.flash("error", "Неверные данные");
      return res.redirect("/login");
    }

    req.session.user = {
      id: user.id,
      username: user.username,
      email: user.email,
      display_name: user.display_name,
      avatar_url: user.avatar_url,
      role: user.role,
    };

    req.flash("success", "С возвращением!");
    return res.redirect("/");
  } finally {
    conn.release();
  }
}

function logout(req, res) {
  // Выход
  req.session.destroy(() => {
    res.redirect("/");
  });
}

module.exports = { renderLogin, renderRegister, postRegister, postLogin, logout };
