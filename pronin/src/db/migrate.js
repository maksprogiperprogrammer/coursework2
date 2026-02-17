const fs = require("fs");
const path = require("path");
const mysql = require("mysql2/promise");
require("dotenv").config();

(async () => {
  const sqlPath = path.join(__dirname, "..", "..", "sql", "01_schema.sql");
  const sqlRaw = fs.readFileSync(sqlPath, "utf-8");

  const conn = await mysql.createConnection({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    multipleStatements: false,
    charset: "utf8mb4",
  });

  try {
    // Выполняем SQL
    const statements = sqlRaw
      .split(";")
      .map(s => s.trim())
      .filter(Boolean);

    for (const stmt of statements) {
      await conn.query(stmt);
    }

    console.log("✅ Миграция выполнена: БД/таблицы/индексы готовы");
  } catch (e) {
    console.error("❌ Ошибка миграции:", e);
    process.exitCode = 1;
  } finally {
    await conn.end();
  }
})();
