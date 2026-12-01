(() => {
"use strict";
const $=id=>document.getElementById(id), canvas=$("game"),ctx=canvas.getContext("2d");
const atlas=new Image(); atlas.src="assets/fantasy_pixel_art_atlas.png";
let atlasReady=false; atlas.onload=()=>{atlasReady=true;draw()};
const tg=window.Telegram?.WebApp; tg?.ready(); tg?.expand();
const classes={
 rogue:{name:"Разбойник",icon:"🗡️",desc:"Быстрые атаки, яд и кровотечение",hp:90,damage:18},
 mage:{name:"Маг",icon:"🔮",desc:"Стихийная магия и дальние атаки",hp:80,damage:23},
 warrior:{name:"Воин",icon:"🛡️",desc:"Высокая защита и запас здоровья",hp:145,damage:13},
 bard:{name:"Бард",icon:"🎸",desc:"Поддержка, лечение и музыкальные волны",hp:100,damage:14},
 fighter:{name:"Боец",icon:"🥊",desc:"Баланс атаки, скорости и защиты",hp:115,damage:17}
};
const races=[
 ["Человек",60,"Универсал: +3% ко всем характеристикам"],
 ["Эльф",50,"Магия: +8% к магическому урону"],
 ["Гоблин",35,"Ловкость: +8% к скорости атак"],
 ["Ангел",10,"Исцеление: +10% к лечению"],
 ["Демон",5,"Порча: +10% к длительности эффектов"],
 ["Дворф",25,"Стойкость: +8% к здоровью"],
 ["Зверолюд",20,"Чутьё: +5% к критическому шансу"],
 ["Нежить",8,"Устойчивость: +5% к сопротивлению эффектам"]
];
const skillBook={
 warrior:[["Рывок","Рывок вперёд и удар по врагам",5,1.8,"physical"],["Землетрясение","Удар по области вокруг героя",10,2.5,"physical"],["Стальная воля","Восстановить здоровье и получить защиту",20,0.0,"heal"]],
 mage:[["Огненный шар","Взрыв огня по области",5,2.2,"fire"],["Ледяная стрела","Мощный дальний ледяной удар",10,2.8,"ice"],["Метеор","Большой магический взрыв",20,4.0,"arcane"]],
 rogue:[["Отравленный клинок","Быстрый удар с ядом",5,1.9,"poison"],["Шквал теней","Несколько быстрых ударов",10,2.7,"shadow"],["Смертельная метка","Сильный критический удар",20,4.2,"shadow"]],
 bard:[["Лечебная мелодия","Лечение героя",5,0.0,"heal"],["Звуковая волна","Волна урона вокруг героя",10,2.2,"arcane"],["Героическая песнь","Лечение и усиление урона",20,0.0,"heal"]],
 fighter:[["Силовой выпад","Мощный удар перед собой",5,2.0,"physical"],["Вихрь ударов","Урон всем рядом",10,2.6,"physical"],["Несокрушимость","Восстановление здоровья",20,0.0,"heal"]]
};
const defaults={name:"Путник",classId:"warrior",classLevel:1,classXp:0,classEvolution:0,race:"Человек",rolls:3,level:1,xp:0,coins:100,rank:"F",done:0,hp:100,inventory:[],settings:{graphics:"high",sound:true,music:true,language:"ru"},zone:"town"};
let save;try{save={...defaults,...JSON.parse(localStorage.getItem("fg-save")||"{}")};save.settings={...defaults.settings,...(save.settings||{})};save.classLevel=save.classLevel||1;save.classXp=save.classXp||0;save.classEvolution=save.classEvolution||0}catch{save={...defaults}}
const persist=()=>{localStorage.setItem("fg-save",JSON.stringify(save));updateHUD()};
const toast=t=>{let e=$("toast");e.textContent=t;e.style.opacity=1;clearTimeout(toast.timer);toast.timer=setTimeout(()=>e.style.opacity=0,1800)};
function updateHUD(){$("topstats").textContent=`Ур. ${save.level} · Класс ${save.classLevel} · Ранг ${save.rank} · ${save.coins} 🪙`;$("hp").textContent=`❤️ ${Math.max(0,Math.ceil(save.hp))} / ${player.maxHp}`;$("place").textContent=save.zone==="town"?"🏘️ Город Гильдейских Врат":"🕳 Каменное подземелье · этаж "+(save.floor||1);$("questhud").textContent=save.activeQuest?`Задание: ${save.activeQuest}`:"Задание: поговори с гильдией";let exit=$("exitDungeon");if(exit)exit.style.display=save.zone==="dungeon"?"block":"none";let skills=skillBook[save.classId]||[];document.querySelectorAll("[data-skill]").forEach((b,i)=>{let s=skills[i];b.textContent=s?(save.classLevel>=s[2]?`${i+1} · ${s[0]}`:`🔒 ${s[2]} ур.`):`${i+1} · —`;b.disabled=!s||save.classLevel<s[2]})}
const player={x:0,y:0,speed:2.5,maxHp:100,invuln:0,attackCd:0,face:1};
let enemies=[],keys={},last=0,worldTime=0,attackFlash=0,particles=[],magicFx=[];
let audioCtx=null,master=null,musicTimer=null,musicMode="";
function audioStart(){if(!save.settings.sound&&!save.settings.music)return;try{audioCtx ||= new (window.AudioContext||window.webkitAudioContext)();audioCtx.resume();master ||= audioCtx.createGain();master.gain.value=.18;master.connect(audioCtx.destination)}catch{}}
function tone(freq,dur,type="sine",vol=.15,when=0,isMusic=false){if(!audioCtx||(!isMusic&&!save.settings.sound)||(isMusic&&!save.settings.music))return;let o=audioCtx.createOscillator(),g=audioCtx.createGain();o.type=type;o.frequency.setValueAtTime(freq,audioCtx.currentTime+when);g.gain.setValueAtTime(vol,audioCtx.currentTime+when);g.gain.exponentialRampToValueAtTime(.001,audioCtx.currentTime+when+dur);o.connect(g);g.connect(master);o.start(audioCtx.currentTime+when);o.stop(audioCtx.currentTime+when+dur+.02)}
function sfx(kind){audioStart();if(kind==="hit"){tone(115,.12,"sawtooth",.22);tone(65,.18,"triangle",.18,.03)}else if(kind==="hurt"){tone(90,.22,"square",.17);tone(55,.18,"sine",.14,.08)}else if(kind==="magic"){tone(520,.3,"sine",.13);tone(780,.35,"triangle",.1,.08)}else if(kind==="heal"){tone(520,.3,"sine",.12);tone(660,.35,"sine",.1,.12);tone(880,.4,"sine",.08,.24)}
else if(kind==="fire"){tone(180,.18,"sawtooth",.18);tone(620,.3,"triangle",.13,.05);tone(95,.25,"sine",.12,.12)}
else if(kind==="ice"){tone(880,.25,"sine",.12);tone(1120,.3,"triangle",.1,.08);tone(420,.22,"sine",.08,.16)}
else if(kind==="shadow"||kind==="poison"){tone(240,.22,"sawtooth",.13);tone(360,.3,"square",.08,.1)}
else if(kind==="arcane"){tone(440,.3,"sine",.14);tone(660,.3,"triangle",.12,.08);tone(990,.4,"sine",.09,.16)}}
function music(mode){if(!save.settings.music||!audioCtx)return;if(musicMode===mode)return;musicMode=mode;clearInterval(musicTimer);let calm=[261.6,329.6,392,329.6,293.7,349.2,440,349.2],battle=[110,146.8,164.8,146.8,98,130.8,164.8,130.8],i=0;musicTimer=setInterval(()=>{if(!save.settings.music)return;let seq=mode==="battle"?battle:calm;let f=seq[i++%seq.length];tone(f,mode==="battle"?.22:.65,mode==="battle"?"triangle":"sine",mode==="battle"?.055:.035,0,true);if(mode==="battle"&&i%2===0)tone(f/2,.12,"sawtooth",.035,0,true)},mode==="battle"?290:680)}
function panel(title,body,buttons=[]){let p=$("panel");p.style.display="block";p.innerHTML=`<h2>${title}</h2>${body}<div class="row">${buttons.map((b,i)=>`<button data-action="${i}" class="${b.primary?"primary":""}">${b.label}</button>`).join("")}</div><div class="row"><button data-close>Закрыть</button></div>`;p.querySelectorAll("[data-action]").forEach(b=>b.onclick=()=>buttons[+b.dataset.action].run());p.querySelector("[data-close]").onclick=()=>p.style.display="none"}
function selectClass(){panel("Создание героя","<p>Выбери класс — от него зависят здоровье и стиль боя.</p>"+Object.entries(classes).map(([k,c])=>`<p>${c.icon} <b>${c.name}</b> — ${c.desc}</p>`).join(""),Object.entries(classes).map(([k,c])=>({label:c.icon+" "+c.name,run:()=>{save.classId=k;player.maxHp=c.hp;save.hp=c.hp;persist();toast("Класс выбран: "+c.name);showCharacter()}})))}
function unlockedSkills(){return (skillBook[save.classId]||[]).filter(s=>save.classLevel>=s[2])}
function skillsPanel(){let list=skillBook[save.classId]||[];panel("Способности класса",`<p>Уровень класса: <b>${save.classLevel}</b> · Опыт класса: ${save.classXp}/100</p>`+list.map(s=>`<p>${save.classLevel>=s[2]?"✅":"🔒"} <b>${s[0]}</b> — открывается на ${s[2]} уровне класса. ${s[1]}</p>`).join("")+`<p>Эволюция класса: <b>${["Начальный путь","Продвинутый путь","Мастер пути"][save.classEvolution]||"Мастер пути"}</b></p>`,[{label:"Эволюционировать класс",primary:true,run:evolveClass},{label:"Назад",run:showCharacter}])}
function evolveClass(){if(save.classLevel<20){toast("Эволюция откроется на 20 уровне класса");return}if(save.classEvolution>=2){toast("Достигнута высшая эволюция");return}save.classEvolution++;save.classLevel=1;save.classXp=0;let bonus=save.classEvolution===1?1.18:1.35;save.classPower=bonus;persist();sfx("arcane");toast("Класс эволюционировал!");skillsPanel()}
function gainClassXp(amount){let before=save.classLevel;save.classXp+=amount;while(save.classXp>=100&&save.classLevel<20){save.classXp-=100;save.classLevel++}if(save.classLevel>before){toast("Уровень класса повышен: "+save.classLevel);sfx("heal")}if(save.classLevel>=20&&save.classEvolution<2)toast("Доступна эволюция класса!");}
function castSkill(index){audioStart();let list=unlockedSkills();let sk=list[index];if(!sk){toast("Способность ещё не открыта");return}if(player.skillCd>0){toast("Способности перезаряжаются");return}player.skillCd=1400;let [name,desc,unlock,mult,type]=sk;let c=classes[save.classId],power=(save.classPower||1);let hit=0;
if(type==="heal"){let amount=save.classId==="bard"?Math.round(player.maxHp*.32):Math.round(player.maxHp*.22);save.hp=Math.min(player.maxHp,save.hp+amount);particles.push({x:player.x,y:player.y,t:35,text:"+"+amount});sfx("heal");}
else {let radius=type==="ice"?175:type==="fire"||type==="arcane"?145:100;for(let e of enemies){if(e.dead)continue;let d=Math.hypot(e.x-player.x,e.y-player.y);if(d<=radius){let damage=Math.round(c.damage*mult*power+(save.level-1)*1.5);e.hp-=damage;hit++;particles.push({x:e.x,y:e.y,t:34,text:"-"+damage,kind:type});if(type==="poison"||type==="ice")e.slow=1800;if(e.hp<=0)defeatEnemy(e)}}sfx(type==="physical"?"hit":type);magicFx.push({x:player.x,y:player.y,t:28,type,radius});}
persist();toast(name+": "+(type==="heal"?"восстановлено здоровье":"поражено целей: "+hit));}
function defeatEnemy(e){if(e.dead)return;e.dead=true;save.coins+=15+Math.floor(Math.random()*20);save.xp+=25;gainClassXp(25);let old=save.level;save.level=Math.floor(save.xp/100)+1;if(save.level>old){player.maxHp+=8;save.hp=player.maxHp;toast("Новый уровень персонажа: "+save.level)}persist()}
function showCharacter(){let c=classes[save.classId],r=races.find(x=>x[0]===save.race);panel("Герой: "+save.name,`<p>${c.icon} <b>${c.name}</b><br>🧬 ${save.race} — ${r?.[2]||""}</p><p>Уровень ${save.level} · Опыт ${save.xp} · Ранг ${save.rank}</p><p>❤️ ${Math.ceil(save.hp)}/${player.maxHp} · 🪙 ${save.coins}</p><p>Бесплатных прокруток расы: ${save.rolls}</p>`,[{label:"Сменить класс",run:selectClass},{label:"✨ Способности / эволюция",run:skillsPanel},{label:"🎲 Прокрутить расу",run:rollRace},{label:"Имя героя",run:renameHero}])}
function renameHero(){panel("Имя героя",'<p>Имя можно изменить через ввод ниже.</p><input id="heroName" maxlength="20" placeholder="Имя персонажа" style="width:100%;padding:10px;border-radius:8px">',[{label:"Сохранить",primary:true,run:()=>{let n=$("heroName").value.trim();if(n)save.name=n;persist();showCharacter()}}])}
function rollRace(){if(save.rolls<=0){toast("Бесплатные прокрутки закончились");return}let total=races.reduce((a,r)=>a+r[1],0),v=Math.random()*total,race=races.find(r=>(v-=r[1])<0);save.race=race[0];save.rolls--;persist();toast("Новая раса: "+race[0]);showCharacter()}
function guild(){let needs={F:5,E:7,D:9,C:10,B:12,A:15};let n=needs[save.rank]||20;panel("Гильдия искателей приключений",`<p>Твой ранг: <b>${save.rank}</b></p><p>Прогресс: ${save.done}/${n} заданий на текущем ранге.</p><p>F — городские поручения. E — лесные вылазки. D и выше — подземелья, боссы и экспедиции.</p>`,[{label:"Взять задание",primary:true,run:quest},{label:"Сдать/обновить",run:()=>{save.done++;let order=["F","E","D","C","B","A","S"],need=needs[save.rank]||20;if(save.done>=need){save.rank=order[Math.min(6,order.indexOf(save.rank)+1)];save.done=0;toast("Повышение ранга! Теперь "+save.rank)}persist();guild()}}])}
function quest(){let list=save.rank==="F"?["Найти потерявшегося кота","Вернуть собаку домой","Отыскать сбежавшую козу"]:["Слизни у лесной тропы","Спасти путников в лесу","Гоблины у старой пещеры","Волки у тракта"];let q=list[Math.floor(Math.random()*list.length)];save.activeQuest=q;persist();panel("Новое задание",`<p><b>${q}</b></p><p>Отправляйся в подземелье или найди противника на карте. Награда: 35–60 монет и опыт.</p>`,[{label:"Начать приключение",primary:true,run:()=>{save.zone="dungeon";spawnEnemies();$("panel").style.display="none";music("battle");updateHUD()}}])}
function dungeon(){panel("Подземелья",`<p>🪨 Каменное подземелье — обычный / сложный.</p><p>🏜 Песчаное — обычный / сложный.</p><p>❄️ Холодная зима — обычный / сложный / кошмар.</p><p>🌋 Бушующая лава — обычный / сложный / кошмар.</p><p>В прототипе доступно первое подземелье. Остальные биомы и кооператив будут добавлены серверным обновлением.</p>`,[{label:"Войти · обычный",primary:true,run:()=>{save.zone="dungeon";spawnEnemies();$("panel").style.display="none";music("battle");updateHUD()}},{label:"Войти · сложный",run:()=>{save.zone="dungeon";spawnEnemies(1.55);$("panel").style.display="none";music("battle");updateHUD()}}])}
function shop(){let items=[["Кожаный шлем",100],["Плащ странника",150],["Стальные перчатки",180],["Амулет путника",220],["Зелье лечения",60]];panel("Лавка у Гильдии",`<p>Монеты: ${save.coins} 🪙</p>`+items.map(x=>`<p>${x[0]} — ${x[1]} 🪙</p>`).join(""),items.map(([name,price])=>({label:name+" · "+price+"🪙",run:()=>{if(save.coins<price){toast("Не хватает монет");return}save.coins-=price;if(name==="Зелье лечения")save.hp=Math.min(player.maxHp,save.hp+40);else save.inventory.push({name,rarity:"Обычный"});persist();shop()}})))}
function bag(){panel("Инвентарь",save.inventory.length?save.inventory.map(i=>`<p>⚪ ${i.name} · ${i.rarity}</p>`).join(""):"<p>Пока пусто. Побеждай врагов, чтобы получить добычу.</p>")}
function settings(){let s=save.settings;panel("Настройки",`<p>Графика: <select id="gfx"><option ${s.graphics==="low"?"selected":""} value="low">Низкая</option><option ${s.graphics==="medium"?"selected":""} value="medium">Средняя</option><option ${s.graphics==="high"?"selected":""} value="high">Высокая</option><option ${s.graphics==="ultra"?"selected":""} value="ultra">Ультра</option></select></p><p>Звуковые эффекты: <button id="snd">${s.sound?"Включены":"Выключены"}</button></p><p>Музыка: <button id="mus">${s.music?"Включена":"Выключена"}</button></p><p>Язык: <select id="lang"><option value="ru">Русский</option><option value="en">English</option></select></p><p>Музыка и эффекты синтезируются в браузере. Нажми на экран один раз, чтобы разрешить звук.</p>`,[{label:"Сохранить",primary:true,run:()=>{s.graphics=$("gfx").value;s.sound=$("snd").textContent==="Включены";s.music=$("mus").textContent==="Включена";s.language=$("lang").value;persist();music(save.zone==="dungeon"?"battle":"calm");$("panel").style.display="none";toast("Настройки сохранены")}}]);$("snd").onclick=()=>{$("snd").textContent=$("snd").textContent==="Включены"?"Выключены":"Включены"};$("mus").onclick=()=>{$("mus").textContent=$("mus").textContent==="Включена"?"Выключена":"Включена"};$("gfx").onchange=()=>draw();$("lang").value=s.language}
function spawnEnemies(mult=1){enemies=[];for(let i=0;i<5;i++)enemies.push({x:150+Math.random()*canvas.width*.6,y:90+Math.random()*canvas.height*.65,hp:35*mult,max:35*mult,damage:7*mult,cd:0,dead:false})}
function attack(){audioStart();if(player.attackCd>0)return;player.attackCd=350;attackFlash=160;let hit=false;for(let e of enemies){if(e.dead)continue;let d=Math.hypot(e.x-player.x,e.y-player.y);if(d<65){let c=classes[save.classId],damage=c.damage+(save.level-1)*2;if(save.classId==="mage"||save.classId==="bard")sfx("magic");else sfx("hit");e.hp-=damage;hit=true;particles.push({x:e.x,y:e.y,t:22,text:"-"+damage});if(e.hp<=0){defeatEnemy(e);let chance=Math.random();if(chance<.32)save.inventory.push({name:["Слизистый осколок","Старый шлем","Каменный амулет"][Math.floor(Math.random()*3)],rarity:chance<.06?"Эпический":"Необычный"});if(save.activeQuest){save.done++;save.activeQuest=null;toast("Задание выполнено! Награда получена")}persist()}}}if(!hit)toast("Подойди ближе к противнику");}
function hurt(e){if(player.invuln>0)return;player.invuln=600;save.hp-=e.damage;sfx("hurt");particles.push({x:player.x,y:player.y,t:22,text:"-"+Math.ceil(e.damage)});if(save.hp<=0){save.hp=player.maxHp;save.coins=Math.max(0,save.coins-10);save.zone="town";enemies=[];music("calm");toast("Ты вернулся в город. Потеряно 10 монет.")}persist()}
function resize(){let r=$("stage").getBoundingClientRect(),dpr=Math.min(devicePixelRatio||1,save.settings.graphics==="low"?1:save.settings.graphics==="medium"?1.5:2);canvas.width=Math.floor(r.width*dpr);canvas.height=Math.floor(r.height*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);canvas._w=r.width;canvas._h=r.height;if(!player.x){player.x=r.width/2;player.y=r.height/2}if(!enemies.length&&save.zone==="dungeon")spawnEnemies()}
function sprite(sx,sy,sw,sh,x,y,dw,dh){
 if(!atlasReady)return;ctx.imageSmoothingEnabled=false;ctx.drawImage(atlas,sx,sy,sw,sh,x,y,dw,dh);
}
function tile(sx,sy,sw,sh,x,y,w,h){
 if(!atlasReady)return;ctx.save();ctx.imageSmoothingEnabled=false;
 for(let yy=y;yy<y+h;yy+=sh*.52)for(let xx=x;xx<x+w;xx+=sw*.52)ctx.drawImage(atlas,sx,sy,sw,sh,xx,yy,sw*.52,sh*.52);
 ctx.restore();
}
function drawTown(w,h){
 ctx.fillStyle="#244c37";ctx.fillRect(0,0,w,h);
 if(atlasReady){
  tile(350,425,95,96,0,0,w,h);
  tile(12,425,110,96,0,h*.53,w,h*.42);
  sprite(95,18,158,168,w*.36,h*.08,w*.28,h*.48);
  sprite(590,8,190,190,w*.34,h*.12,w*.23,h*.39);
  sprite(770,10,165,185,w*.08,h*.19,w*.17,h*.32);
  sprite(320,22,145,175,w*.60,h*.19,w*.16,h*.32);
  sprite(1280,70,145,125,w*.78,h*.24,w*.17,h*.25);
  sprite(1120,15,145,180,w*.86,h*.06,w*.10,h*.27);
  sprite(930,195,95,112,w*.45,h*.48,w*.11,h*.22);
  sprite(1190,185,110,120,w*.02,h*.36,w*.12,h*.24);
  sprite(1320,185,100,120,w*.88,h*.39,w*.10,h*.22);
 }else{ctx.fillStyle="#9e8a65";ctx.fillRect(0,h*.55,w,h*.4)}
 ctx.fillStyle="#f6dfaa";ctx.font="bold 12px monospace";ctx.fillText("ГИЛЬДИЯ",w*.43,h*.52);ctx.fillText("РЫНОК",w*.82,h*.53);
}
function drawDungeon(w,h){
 ctx.fillStyle="#171b2a";ctx.fillRect(0,0,w,h);
 if(atlasReady){
  tile(560,425,105,95,0,0,w,h);
  sprite(790,425,120,105,w*.40,h*.02,w*.20,h*.23);
  sprite(910,425,110,105,w*.42,h*.68,w*.16,h*.23);
  sprite(1020,425,90,105,w*.05,h*.08,w*.11,h*.22);
  sprite(1020,425,90,105,w*.84,h*.08,w*.11,h*.22);
  sprite(1080,425,110,105,w*.82,h*.70,w*.13,h*.20);
 }else{ctx.fillStyle="#343e48";ctx.fillRect(0,0,w,h)}
 ctx.fillStyle="#d7c6a4";ctx.font="bold 13px monospace";ctx.fillText("КАМЕННОЕ ПОДЗЕМЕЛЬЕ · ЭТАЖ "+(save.floor||1),12,h-14);
}
function drawCharacter(x,y){
 ctx.save();ctx.fillStyle="#090d16aa";ctx.beginPath();ctx.ellipse(x,y+15,19,7,0,0,Math.PI*2);ctx.fill();
 if(atlasReady){const frames={warrior:[38,545,82,112],rogue:[345,545,83,112],mage:[608,545,70,112],bard:[40,670,84,112],fighter:[605,670,84,112]};const f=frames[save.classId]||frames.warrior;sprite(f[0],f[1],f[2],f[3],x-24,y-47,48,64)}
 else{ctx.translate(x,y);ctx.fillStyle="#5266a5";ctx.fillRect(-10,-8,20,25);ctx.fillStyle="#e5b68b";ctx.beginPath();ctx.arc(0,-16,9,0,7);ctx.fill()}
 ctx.restore();
}
function drawEnemy(e){
 if(atlasReady)sprite(975,565,72,72,e.x-24,e.y-25,48,48);
 else{ctx.fillStyle="#70a84e";ctx.beginPath();ctx.arc(e.x,e.y,14,0,7);ctx.fill()}
 ctx.fillStyle="#1a171b";ctx.fillRect(e.x-18,e.y-34,36,4);ctx.fillStyle="#d84e48";ctx.fillRect(e.x-18,e.y-34,36*Math.max(0,e.hp/e.max),4);
}
function draw(){let w=canvas._w||canvas.clientWidth,h=canvas._h||canvas.clientHeight;if(!w||!h)return;ctx.clearRect(0,0,w,h);if(save.zone==="town")drawTown(w,h);else drawDungeon(w,h);if(save.settings.graphics!=="low"){ctx.globalAlpha=.12;for(let i=0;i<20;i++){ctx.fillStyle="#fff";ctx.fillRect((i*97+worldTime*.015)%w,(i*53)%h,2,2)}ctx.globalAlpha=1}for(let e of enemies)if(!e.dead)drawEnemy(e);drawCharacter(player.x,player.y);if(attackFlash>0){ctx.strokeStyle="#f5dc9b";ctx.lineWidth=4;ctx.beginPath();ctx.arc(player.x,player.y,35,worldTime/100,worldTime/100+2.2);ctx.stroke()}for(let fx of magicFx){ctx.save();ctx.globalAlpha=Math.max(0,fx.t/28);let art={fire:[770,805,95,105],ice:[660,805,95,105],poison:[300,805,70,75],shadow:[390,805,105,90],arcane:[5,805,95,95],physical:[560,805,95,90]}[fx.type]||[5,805,95,95];if(atlasReady){let size=Math.max(48,Math.min(150,fx.radius*.72));sprite(art[0],art[1],art[2],art[3],fx.x-size/2,fx.y-size/2,size,size)}else{ctx.lineWidth=5;ctx.strokeStyle="#d7b8ff";ctx.beginPath();ctx.arc(fx.x,fx.y,fx.radius*(1-fx.t/56),0,Math.PI*2);ctx.stroke()}ctx.restore();fx.t--}magicFx=magicFx.filter(f=>f.t>0);for(let p of particles){ctx.fillStyle=p.kind==="fire"?"#ffb04a":p.kind==="ice"?"#9df4ff":p.kind==="poison"?"#9ce85e":"#ffe5a8";ctx.font="bold 13px sans-serif";ctx.fillText(p.text,p.x,p.y-p.t);p.t--}particles=particles.filter(p=>p.t>0)}
function loop(t){let dt=Math.min(40,t-last||16);last=t;worldTime+=dt;let dx=0,dy=0;if(keys.up||keys.w)dy--;if(keys.down||keys.s)dy++;if(keys.left||keys.a)dx--;if(keys.right||keys.d)dx++;let len=Math.hypot(dx,dy)||1;player.x+=dx/len*player.speed*dt/16;player.y+=dy/len*player.speed*dt/16;let w=canvas._w||canvas.clientWidth,h=canvas._h||canvas.clientHeight;player.x=Math.max(18,Math.min(w-18,player.x));player.y=Math.max(35,Math.min(h-22,player.y));player.invuln=Math.max(0,player.invuln-dt);player.attackCd=Math.max(0,player.attackCd-dt);player.skillCd=Math.max(0,(player.skillCd||0)-dt);attackFlash=Math.max(0,attackFlash-dt);if(save.zone==="dungeon"){for(let e of enemies){if(e.dead)continue;let d=Math.hypot(player.x-e.x,player.y-e.y);if(d>27){let slow=e.slow>0?.25:1;e.slow=Math.max(0,(e.slow||0)-dt);e.x+=(player.x-e.x)/d*.65*slow*dt/16;e.y+=(player.y-e.y)/d*.65*slow*dt/16}else{e.cd-=dt;if(e.cd<=0){hurt(e);e.cd=900}}}if(enemies.length&&enemies.every(e=>e.dead)){enemies=[];save.floor=save.floor||1;toast("Этаж "+save.floor+" очищен! Нажми «Следующий этаж».");save.coins+=50;save.xp+=40;gainClassXp(40);persist();$("nextFloor").style.display="block"}}draw();requestAnimationFrame(loop)}
window.addEventListener("resize",resize);window.addEventListener("keydown",e=>{let k=e.key.toLowerCase();if(["arrowup","arrowdown","arrowleft","arrowright"," "].includes(k))e.preventDefault();keys[{arrowup:"up",arrowdown:"down",arrowleft:"left",arrowright:"right"," ":"attack"}[k]||k]=true;if(k===" ")attack();if(["1","2","3"].includes(k))castSkill(Number(k)-1)});window.addEventListener("keyup",e=>{let k=e.key.toLowerCase();keys[{arrowup:"up",arrowdown:"down",arrowleft:"left",arrowright:"right"}[k]||k]=false});
document.querySelectorAll("[data-dir]").forEach(b=>{let d=b.dataset.dir;b.addEventListener("pointerdown",e=>{e.preventDefault();keys[d]=true});["pointerup","pointerleave","pointercancel"].forEach(ev=>b.addEventListener(ev,()=>keys[d]=false))});
$("attack").onclick=attack;document.querySelectorAll("[data-skill]").forEach(b=>b.onclick=()=>castSkill(Number(b.dataset.skill)));$("nextFloor").onclick=()=>{save.floor=(save.floor||1)+1;spawnEnemies(1+(save.floor-1)*.18);$("nextFloor").style.display="none";updateHUD();toast("Этаж "+save.floor)};$("exitDungeon").onclick=()=>{save.zone="town";save.floor=1;enemies=[];persist();music("calm");$("nextFloor").style.display="none";toast("Возвращение в город")};canvas.addEventListener("pointerdown",e=>{audioStart();let rect=canvas.getBoundingClientRect(),x=e.clientX-rect.left,y=e.clientY-rect.top;if(save.zone==="town"&&y<rect.height*.38){guild()}else attack()});
$("charBtn").onclick=showCharacter;$("guildBtn").onclick=guild;$("dungeonBtn").onclick=dungeon;$("shopBtn").onclick=shop;$("bagBtn").onclick=bag;$("settingsBtn").onclick=settings;
if(!localStorage.getItem("fg-intro")){localStorage.setItem("fg-intro","1");selectClass()}else{player.maxHp=classes[save.classId]?.hp||100;save.hp=Math.min(save.hp,player.maxHp);player.x=innerWidth*.5;player.y=innerHeight*.5;music("calm")}
resize();updateHUD();requestAnimationFrame(loop);
})();