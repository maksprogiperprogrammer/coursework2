const app = require("./app");
const fs = require("fs");
const path = require("path");

const PORT = process.env.PORT || 3000;

function ensureDir(p) {
  try { fs.mkdirSync(p, { recursive: true }); } catch (e) {}
}

ensureDir(path.join(__dirname, "..", "public", "uploads"));
ensureDir(path.join(__dirname, "..", "public", "uploads", "posts"));

app.listen(PORT, () => {
  console.log(`Game Forum running on http://localhost:${PORT}`);
});
