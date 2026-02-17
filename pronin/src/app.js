const path = require("path");
const express = require("express");
const session = require("express-session");
const flash = require("connect-flash");
const helmet = require("helmet");
const morgan = require("morgan");
const rateLimit = require("express-rate-limit");
const methodOverride = require("method-override");
require("dotenv").config();

const locals = require("./middleware/locals");

const homeRoutes = require("./routes/home.routes");
const authRoutes = require("./routes/auth.routes");
const postsRoutes = require("./routes/posts.routes");
const profileRoutes = require("./routes/profile.routes");
const favoritesRoutes = require("./routes/favorites.routes");
const adminRoutes = require("./routes/admin.routes");

const app = express();

app.disable("x-powered-by");

if (process.env.NODE_ENV === "production") {
  app.set("trust proxy", 1);
}

// Безопасные заголовки
app.use(helmet({ contentSecurityPolicy: false }));

// Логи
app.use(morgan("dev"));

// Ограничение частоты запросов
app.use(rateLimit({ windowMs: 60 * 1000, max: 240 }));

// Парсинг
app.use(express.urlencoded({ extended: true, limit: "1mb" }));
app.use(express.json({ limit: "1mb" }));

// PUT/DELETE из форм
app.use(methodOverride("_method"));

// Статика
app.use(express.static(path.join(__dirname, "..", "public")));

// Сессии
app.use(
  session({
    secret: process.env.SESSION_SECRET || "dev_secret",
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
    },
  })
);

// Flash
app.use(flash());

// Локальные переменные для EJS
app.use(locals);

// Шаблоны
const expressLayouts = require("express-ejs-layouts");

app.set("view engine", "ejs");
app.use(expressLayouts);
app.set("layout", "layouts/main");
app.set("views", path.join(__dirname, "views"));

// Роуты
app.use("/", homeRoutes);
app.use("/", authRoutes);
app.use("/", postsRoutes);
app.use("/", profileRoutes);
app.use("/", favoritesRoutes);
app.use("/", adminRoutes);

// 404
app.use((req, res) => {
  res.status(404).render("pages/404", { title: "Страница не найдена" });
});

// Обработчик ошибок
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).render("pages/500", { title: "Ошибка сервера", error: err });
});

module.exports = app;
