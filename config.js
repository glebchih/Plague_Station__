window.CONFIG = {
  characters: [
    { id:'einstein', name:'Альберт Эйнштейн',
      ability:'Теория относительности',
      desc:'Чинит генераторы на 35% быстрее обычного. Гений прогресса — даже посреди чумы.',
      skin:0xc9a882, coat:0x33333c, vest:0x6a6a72, accent:0x7a1f2b, hair:0xd8d2c8 },
    { id:'newton', name:'Исаак Ньютон',
      ability:'Гравитация',
      desc:'Каждые 20 секунд видит ауру Доктора сквозь стены в радиусе 40 метров.',
      skin:0xbfa080, coat:0x5a4632, vest:0x4a3a2a, accent:0x8a7a5a, hair:0xc8c0b0 },
    { id:'tesla', name:'Никола Тесла',
      ability:'Индукция',
      desc:'После оглушения Доктора паллетой получает рывок скорости на 4 секунды.',
      skin:0xd0b090, coat:0x1c2030, vest:0x2a2f42, accent:0x8a8a9a, hair:0x20180f },
    { id:'darwin', name:'Чарльз Дарвин',
      ability:'Эволюция',
      desc:'Раны затягиваются сами: медленно восстанавливает здоровье и лечит союзников на 50% быстрее.',
      skin:0xc8a888, coat:0x7a6a4a, vest:0x5a4c34, accent:0x9a8a5a, hair:0x9a8a7a }
  ],
  killer: { id:'doctor', name:'Чумной доктор',
    ability:'Моровое поветрие',
    desc:'Медленнее выжившего на спринте, но его удар достаёт дальше, а клюв чует страх: выжившие рядом с ним дышат чаще.',
    skin:0x2a2a28, coat:0x1a1a18, accent:0x8a7a4a },
  defaults: { survivorBots:3, difficulty:'normal', gensNeeded:5 },
  // боевые константы
  walk: 4.2, sprint: 6.4, killerSpeed: 5.9, killerRadius: 0.75, killerReach: 2.6,
  hitCooldown: 1.4, stunTime: 3.2,
  repairRate: 9.0, genTotal: 7,
  hookDeathTime: 70, healTime: 8,
  viewDist: { easy: 14, normal: 20, hard: 30 }
};
