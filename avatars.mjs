// Stable positions 1–18 are stored in projects. Append rather than reorder.
const ink='#342338', cream='#fff9df';
const path=(d,c=ink,s='none',w=2.8)=>`<path d="${d}" fill="${c}" stroke="${s}" stroke-width="${w}"/>`;
const line=(d,c=ink,w=3)=>path(d,'none',c,w);
const oval=(x,y,a,b,c,s='none',w=2.8)=>`<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${c}" stroke="${s}" stroke-width="${w}"/>`;
const mirror=s=>s+`<g transform="translate(100 0) scale(-1 1)">${s}</g>`;
const star=(x,y,r)=>`<g transform="translate(${x} ${y}) scale(${r/10})">${path('M0 -10Q1 -1 9 0Q1 2 0 10Q-2 1 -9 0Q-2 -1 0 -10','white')}</g>`;
const eyes=(dx=16,y=53,mode='')=>{
 const x=50-dx;
 const eye=oval(x,y,7.1,9.4,ink)+oval(x+1,y+3,4.8,4,'#875060')+oval(x-2,y-4,3.1,3,'white')+oval(x+3,y+3,1.6,1.6,'white');
 const arc=line(`M${x-6} ${y+1}q6 -10 12 0`,ink,3.8);
 return mode==='happy'?mirror(arc):mode==='wink'?eye+`<g transform="translate(100 0) scale(-1 1)">${arc}</g>`:mirror(eye);
};
const blush=(x=22,y=64)=>mirror(oval(x,y,6.8,3.7,'#ff8a97')+line(`M${x-3} ${y+1}l2 -2m2 2 2 -2`,'#ffcfbd',1.3));
const smile=line('M43 66Q50 74 57 66');
const laugh=path('M41 64Q50 67 59 64Q57 78 50 78Q43 78 41 64Z',ink,ink)+path('M45 72Q50 68 55 72Q50 82 45 72','#ff8393');
const snout=path('M45 60Q50 58 55 60Q50 70 45 60',ink,ink,1.5)+line('M50 64C50 71 42 73 39 68M50 64C50 71 58 73 61 68',ink,2.4);
const hood=(c,y=55,w=39,h=35)=>oval(50,y,w,h,c,ink);
const bulb=(x,y,r,c)=>oval(x,y,r,r,c,ink)+oval(x-2,y-3,r*.42,r*.28,'#fff9');
const bow=`<g transform="translate(73 26) rotate(22)">${mirror(path('M0 0Q-19 -17 -15 -3Q-19 13 0 3Z','#ff4d75',ink,2.4))}${bulb(0,1,5,'#ffce49')}</g>`;
const scarf=c=>path('M23 79Q50 91 77 79L86 103H14Z',c,ink)+line('M31 88Q50 97 69 88','#fff9',3);
const tuft=c=>path('M34 27Q28 15 43 19Q43 4 54 17Q74 8 63 27',c,ink);
const fur=(c)=>mirror(oval(22,29,16,16,c,ink)+oval(22,29,9,9,'#ffb0a5'));
const cheek=oval(50,65,20,13,cream);
const entries=[
 ['冰沙海雀','#99edff','#4395ec',scarf('#ff624a')+hood('#284575',50,38,37)+path('M50 40C14 6 1 87 50 84C99 87 86 6 50 40',cream)+eyes(15,51)+blush(24,62)+path('M38 63Q50 52 62 63Q49 78 38 63Z','#ffb827',ink,2.4)+line('M41 63H59',ink,1.8)+line('M29 26Q40 17 48 21','#7499d3',4)],
 ['桃汽泡','#ffedab','#ffab65',scarf('#89d648')+mirror(path('M19 44Q-3 8 41 20Z','#f36a91',ink))+hood('#ffaec1',52,40,35)+blush(22,63)+eyes(17,49,'wink')+oval(50,64,15,10,'#f87997',ink)+mirror(oval(44,64,2.3,4,ink))+line('M44 23C37 11 56 7 54 15Q51 21 48 15',ink,2.6)+bow],
 ['栗子猕猴','#a5f6cc','#33a491',scarf('#ffbd25')+mirror(bulb(14,56,12,'#c87a4d'))+hood('#a95731',49,36,38)+path('M50 37C17 13 9 62 26 62C9 87 91 87 74 62C91 62 83 13 50 37','#ffe1ae')+eyes(14,49,'happy')+blush(29,63)+laugh+line('M43 25Q63 23 53 16Q47 15 49 19','#f6b255',3)],
 ['橘子巡警','#9cdcff','#797ee2',scarf('#509dff')+mirror(path('M13 53L12 15Q12 9 40 28','#ffaf37',ink)+path('M19 38L18 22L30 31','#ff7874'))+hood('#ffb532',54,39,33)+mirror(path('M38 24L43 36L46 22M12 55L24 59L12 61','#cf602a'))+path('M49 43Q45 59 34 61Q16 77 50 85Q84 77 66 61Q55 59 49 43',cream)+eyes(17,51)+snout+mirror(line('M22 65L6 62M22 70L8 74',ink,2))],
 ['蓝莓仓鼠','#ffbdd8','#b485ff',fur('#9d94ce')+hood('#bbb9ed',54,37,34)+oval(50,69,30,17,cream)+blush(22,62)+eyes(14,52)+path('M45 66H55L54 76H46Z','white',ink,2)+snout+bow],
 ['蜂蜜熊','#aaf0ff','#45a9d2',fur('#af6b40')+hood('#d98645',52,38,35)+cheek+eyes(17,50)+snout+blush(22,64)+path('M40 18L35 5L47 10L52 2L58 11L70 7L64 22Z','#ffd83e',ink,2.3)+star(53,13,5)],
 ['月亮奶兔','#ffcced','#e067af',scarf('#6c75ee')+mirror(oval(33,30,11,26,cream,ink)+oval(33,26,5,16,'#ffa8c7'))+hood(cream,62,36,28)+eyes(15,58)+blush(24,70)+line('M45 67Q50 75 55 67')+bow],
 ['柠檬啾','#bcf5cf','#49c8aa',scarf('#ff7440')+tuft('#ffda31')+hood('#ffdf35',55,38,34)+eyes(17,51,'wink')+blush(22,65)+path('M34 64Q50 48 66 64Q64 76 50 75Q36 76 34 64Z','#ff8f26',ink)+line('M35 65Q50 70 65 65',ink,2)+oval(33,35,6,3,'#fff9')],
 ['可可飞耳','#ffe8a6','#f2a960',scarf('#5edbd5')+hood('#ffdfac',51,36,36)+mirror(path('M32 22Q20 8 8 37Q-2 71 19 62Q29 43 32 22Z','#9f5535',ink))+oval(65,49,13,16,'#dd884a')+eyes(15,50)+cheek+path('M44 67V74Q50 88 56 74V67','#f86583',ink,2)+snout],
 ['薄荷跳跳','#ffe6bf','#ff9379',scarf('#f35465')+hood('#89df55',60,40,28)+mirror(oval(29,37,19,20,'#89df55',ink)+oval(29,38,14,14,cream))+eyes(21,38)+blush(20,63)+line('M32 62Q50 79 68 62',ink,3.4)+mirror(oval(47,54,1.5,2,ink))],
 ['海盐鲸','#81eff8','#328ee8',path('M29 64Q2 53 5 73Q8 81 29 71M71 64Q98 53 95 73Q92 81 71 71','#4589da',ink)+hood('#69b9ff',56,38,34)+path('M16 65Q50 57 84 65C75 96 25 96 16 65',cream)+eyes(18,52,'happy')+blush(25,62)+smile+line('M50 23Q47 6 36 10M50 23Q54 4 65 12','#185d9b',4)+star(72,22,6)],
 ['豆乳海豹','#bebaff','#7658bb',hood('#f5f1ff',55,39,34)+eyes(18,51)+blush(23,61)+snout+mirror(line('M33 65L12 63M32 70L17 75',ink,2))+path('M25 28C26 10 59 6 70 20L71 26L27 34Z','#ea4167',ink)+bulb(41,12,6,'#ffce3f')+line('M36 23L55 19','white',2)],
 ['樱桃双丸','#ffecd2','#ff91a9',scarf('#ff6185')+mirror(bulb(21,27,18,'#723765'))+hood('#532951',51,37,35)+hood('#ffddbc',56,32,28)+path('M17 49Q21 11 56 20Q79 21 83 48L66 39L63 45L49 34Q37 47 17 49','#532951')+eyes(14,56)+blush(26,66)+smile+bow],
 ['像素电台','#91fbdf','#43a3aa',scarf('#38dfce')+hood('#273552',49,37,38)+hood('#ffcf96',56,32,28)+path('M17 50L19 26L40 16L72 21L84 51L61 34L64 45L47 37L31 46L33 38Z','#273552')+mirror(oval(14,55,8,16,'#3ff5dc',ink)+line('M14 50V59','white',3))+eyes(14,55,'wink')+laugh+line('M25 25L37 21','#6483a4',4)],
 ['焦糖卷卷','#b6e6ff','#6891f6',scarf('#ff8a3b')+hood('#a45634',50,37,35)+hood('#ffdbaf',56,33,29)+mirror(bulb(29,29,14,'#c86c32'))+bulb(49,24,17,'#e6863a')+eyes(15,54)+blush(26,67)+smile+mirror(oval(35,54,12,12,'none',ink,2.2))+line('M47 54H53',ink,2)],
 ['葡萄星星','#ffe89c','#ff9574',scarf('#9b5ff7')+hood('#a264e4',51,39,40)+hood('#ffe2ce',56,32,28)+path('M14 47Q28 5 65 22L85 49Q59 48 53 31Q45 45 14 47','#a264e4')+star(29,30,10)+star(40,23,5)+eyes(14,55,'happy')+laugh+blush(25,65)],
 ['墨镜浣熊','#fac683','#f36b5a',scarf('#f83958')+fur('#596584')+hood('#96a1ba',54,39,33)+cheek+snout+mirror(path('M13 42H48Q48 65 25 59Q17 57 13 42Z','#211c3a',ink)+line('M24 51L31 45M31 54L40 46','#8dcffd',2.8))+line('M46 45H54',ink,5)],
 ['小火龙','#accfff','#726bdc',scarf('#ffc429')+mirror(path('M24 38Q9 29 16 9Q27 24 39 21','#ffe556',ink))+hood('#ff694b',53,38,35)+path('M39 23Q56 13 49 4Q70 17 57 29','#ffbd29',ink)+eyes(17,50)+oval(50,68,25,15,'#ffc46c',ink,2.3)+mirror(oval(43,62,2,2.6,ink))+smile+path('M38 68L43 76L46 69','white',ink,1.6)]
];
function portrait([name,top,bottom,art],i){
 const id='df'+i;
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><title>${name}</title><defs><linearGradient id="${id}" x2="0" y2="1"><stop stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/></linearGradient><clipPath id="${id}c"><circle cx="50" cy="50" r="49"/></clipPath></defs><g clip-path="url(#${id}c)" stroke-linecap="round" stroke-linejoin="round"><circle cx="50" cy="50" r="50" fill="url(#${id})"/>${star(12,31,6)}${star(86,74,8)}${art}${star(83,25,6)}</g></svg>`;
}
export const portraits=entries.map((entry,i)=>[entry[0],'data:image/svg+xml;base64,'+Buffer.from(portrait(entry,i)).toString('base64')]);
export const sheet=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 360">${entries.map((e,i)=>portrait(e,i).replace('<svg ',`<svg x="${10+i%6*120}" y="${10+Math.floor(i/6)*120}" width="100" height="100" `)).join('')}</svg>`;
