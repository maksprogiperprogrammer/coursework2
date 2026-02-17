module.exports = {
  categories: [
    { title: "PC", slug: "pc", sections: [
      { title: "Steam / Epic / Battle.net", slug: "launchers", description: "Обсуждение лаунчеров и магазинов." },
      { title: "Железо и настройки", slug: "hardware", description: "FPS, видеокарты, сборки, оптимизация." },
    ]},
    { title: "Консоли", slug: "consoles", sections: [
      { title: "PlayStation", slug: "ps", description: "Новости, релизы и обсуждения PS." },
      { title: "Xbox", slug: "xbox", description: "Game Pass, релизы и обсуждения Xbox." },
      { title: "Nintendo", slug: "nintendo", description: "Switch и игры Nintendo." },
    ]},
    { title: "Онлайн и ММО", slug: "mmo", sections: [
      { title: "Кланы и гильдии", slug: "guilds", description: "Поиск тиммейтов и совместная игра." },
      { title: "События и патчи", slug: "patches", description: "Обсуждение обновлений и меты." },
    ]},
    { title: "Киберспорт", slug: "esports", sections: [
      { title: "Турниры", slug: "tournaments", description: "Расписания, результаты, обсуждения." },
      { title: "Команды и игроки", slug: "teams", description: "Составы, трансферы, аналитика." },
    ]},
  ],
  demoPosts: [
    {
      title: "Какой сейчас лучший кооп на двоих на ПК?",
      body: "Посоветуйте 5–7 игр для вечерних сессий. Желательно без гринда и с нормальной сюжеткой.",
      categorySlug: "pc",
      sectionSlug: "launchers",
    },
    {
      title: "Оптимизация: фризы в новых релизах — что делаете в первую очередь?",
      body: "Интересует чек‑лист: драйверы, shader cache, настройки Windows, undervolt и т.д.",
      categorySlug: "pc",
      sectionSlug: "hardware",
    },
    {
      title: "PlayStation: что ждёте в этом году из эксклюзивов?",
      body: "Давайте без холиваров 🙂 Просто список ожиданий + почему.",
      categorySlug: "consoles",
      sectionSlug: "ps",
    },
    {
      title: "Nintendo: топ инди на Switch?",
      body: "Хочется что-то короткое, но залипательное. В идеале roguelite или метроидвания.",
      categorySlug: "consoles",
      sectionSlug: "nintendo",
    },
    {
      title: "Киберспорт: кто ваш фаворит на ближайший турнир?",
      body: "Пишите прогнозы и аргументы. Интересно сравнить мнения.",
      categorySlug: "esports",
      sectionSlug: "tournaments",
    },
  ],
  demoComments: [
    "Возьмите It Takes Two, A Way Out и на десерт Overcooked 2.",
    "Undervolt + отключить лишние оверлеи (Discord/GeForce Experience) часто решают половину бед.",
    "Жду новый экшен‑адвенчур, но боюсь, что релиз снова уедет.",
    "Hades на Switch — классика, ещё рекомендую Dead Cells.",
    "Ставлю на тех, у кого стабильная мид‑гейм дисциплина."
  ],
};
