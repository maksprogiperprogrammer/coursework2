(function () {
  const buttons = () => Array.from(document.querySelectorAll(".fav-btn[data-post-id]"));

  async function toggle(btn) {
    const postId = btn.dataset.postId;
    try {
      const r = await fetch(`/api/favorites/${postId}/toggle`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });

      if (r.status === 401) {
        // Если нет сессии — отправим на логин
        window.location.href = "/login";
        return;
      }

      const data = await r.json();
      if (!data.ok) return;

      btn.classList.toggle("is-on", !!data.isFav);

      const text = btn.querySelector(".fav-btn__text");
      if (text) text.textContent = data.isFav ? "В сохраненных" : "Сохранить";
    } catch (e) {
      console.error(e);
    }
  }

  document.addEventListener("click", (e) => {
    const btn = e.target.closest(".fav-btn");
    if (!btn) return;
    if (btn.disabled) return;
    toggle(btn);
  });
})();
