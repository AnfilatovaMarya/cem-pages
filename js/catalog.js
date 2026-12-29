(() => {
  const requested = new URLSearchParams(location.search).get('letter') || 'А';
  const letter = requested.trim().toUpperCase();
  if (!/^[А-ЯЁ]$/.test(letter) || letter === 'А') return;
  document.getElementById('catalog-title').textContent = 'Заболевания и симптомы на букву ' + letter;
  const additional = [
    ['Бронхит', 'Гастрит', 'Мигрень', 'Подагра', 'Цистит'],
    ['Боль в животе', 'Головная боль', 'Зуд', 'Кашель', 'Сердцебиение', 'Тошнота']
  ];
  ['ill', 'sign'].forEach((id, index) => {
    const matches = additional[index].filter(item => item.startsWith(letter));
    document.getElementById(id).replaceChildren(...(matches.length ? matches : ['Список пока не заполнен']).map(text => {
      const row = document.createElement('li');
      if (matches.length) {
        const link = document.createElement('a');
        link.href = 'https://ru.wikipedia.org/wiki/Служебная:Поиск?search=' + encodeURIComponent(text);
        link.textContent = text;
        row.append(link);
      } else row.textContent = text;
      return row;
    }));
  });
})();
