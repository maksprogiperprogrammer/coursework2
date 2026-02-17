(function () {
  const btn = document.getElementById("loadMoreBtn");
  if (!btn) return;

  const list = document.getElementById("commentsList");
  const totalEl = document.getElementById("commentsTotal");

  function escapeHtml(s) {
    return String(s)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;");
  }

  function renderComment(c) {
    const initial = (c.display_name || c.username || "U")[0].toUpperCase();
    const avatar = c.avatar_url
      ? `<img src="${c.avatar_url}" alt="avatar" />`
      : "";

    const body = escapeHtml(c.body).replaceAll("\n", "<br/>");
    const dt = new Date(c.created_at).toLocaleString("ru-RU");

    const div = document.createElement("div");
    div.className = "comment";
    div.innerHTML = `
      <div class="comment__author">
        <span class="avatar avatar--xs" data-initial="${initial}">${avatar}</span>
        <a class="author" href="/users/${c.author_id}">${escapeHtml(c.display_name || c.username || "Пользователь")}</a>
        <span class="muted">• ${dt}</span>
      </div>
      <div class="comment__body">${body}</div>
    `;
    return div;
  }

  btn.addEventListener("click", async () => {
    const postId = btn.dataset.postId;
    const page = Number(btn.dataset.page || 2);
    const pageSize = Number(btn.dataset.pageSize || 8);

    btn.disabled = true;
    btn.textContent = "Загрузка...";

    try {
      const r = await fetch(`/api/posts/${postId}/comments?page=${page}&pageSize=${pageSize}`);
      const data = await r.json();
      if (!data.ok) return;

      data.items.forEach((c) => list.appendChild(renderComment(c)));

      // Следующая страница
      btn.dataset.page = String(page + 1);

      // Если пришло меньше pageSize — значит, больше нет
      if (!data.items.length || data.items.length < pageSize) {
        btn.remove();
      } else {
        btn.disabled = false;
        btn.textContent = "Показать ещё";
      }
    } catch (e) {
      console.error(e);
      btn.disabled = false;
      btn.textContent = "Показать ещё";
    }
  });
})();
