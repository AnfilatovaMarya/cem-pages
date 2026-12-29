(() => {
  const groups = {
    'Сердце':['Аритмия|Артериальная гипертензия|Аортальный стеноз','Сердцебиение'],
    'Дыхание':['Аллергический ринит|Бронхит','Кашель|Аносмия'],
    'Кожа':['Атопический дерматит','Акне|Ангиоотёк|Зуд'],
    'Голова':['Мигрень','Асимметрия лица|Головная боль'],
    'Живот':['Гастрит','Боль в животе|Тошнота'],
    'Суставы':['Подагра|Артрит','Боль в суставах'],
    'Мочевая система':['Цистит','Анурия'],
    'Другие направления':['Анемия|Аденомиоз','Апатия|Ацидоз']
  };
  const inventories = [0,1].map(i=>[...new Set(Object.values(groups).flatMap(g=>g[i].split('|')))].sort((a,b)=>a.localeCompare(b,'ru')));
  const search=document.querySelector('#query');
  function link(parent,text,key,value){
    const a=document.createElement('a');a.textContent=text;a.href='?'+new URLSearchParams({[key]:value});parent.append(a);
  }
  for(const l of 'АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЭЮЯ')link(letters,l,'letter',l);
  for(const area of Object.keys(groups))link(areas,area,'area',area);
  for(const term of ['Анемия','Головная боль','Подагра'])link(popular,term,'q',term);
  function render(){
    const p=new URLSearchParams(location.search),q=p.get('q')||'',area=p.get('area'),l=(p.get('letter')||'А').toLocaleUpperCase('ru');search.value=q;
    selection.textContent=q?'Поиск · '+q:groups[area]?area:'На букву «'+l+'»';
    document.querySelectorAll('.cat-chips a,#areas a').forEach(a=>{const target=new URL(a.href).searchParams;a.setAttribute('aria-current',String(q?target.get('q')===q:groups[area]?target.get('area')===area:target.get('letter')===l))});
    [ill,sign].forEach((ul,i)=>{const items=q?inventories[i].filter(x=>x.toLowerCase().includes(q.toLowerCase())):groups[area]?groups[area][i].split('|'):inventories[i].filter(x=>x.startsWith(l));ul.replaceChildren();for(const name of items.length?items:['В этом разделе пока нет материалов']){const li=document.createElement('li');li.textContent=name;ul.append(li)}});
  }
  document.querySelector('.cat-tools').addEventListener('click',e=>{const a=e.target.closest('a');if(!a||new URL(a.href).pathname!==location.pathname||e.ctrlKey||e.metaKey)return;e.preventDefault();history.pushState(null,'',a.href);render();document.querySelector('#results').scrollIntoView({block:'start'})});
  search.addEventListener('input',()=>{history.replaceState(null,'','?'+new URLSearchParams({q:search.value}));render()});
  window.addEventListener('popstate',render);render();
})();
