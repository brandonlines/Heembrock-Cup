import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const code=['season','league','odds','press'].map(x=>readFileSync(new URL('../docs/'+x+'.js',import.meta.url),'utf8')).join('\n');
const {press,league,games,sides}=vm.runInNewContext(code+';({press:window.cupPress,league:poolLeague,games,sides})',{
 window:{},atob,clearInterval,esc:x=>String(x).replaceAll('<','&lt;'),dateText:x=>String(x)
});
test('HAL stays outside the field and follows a legal bracket',()=>{
 const bot=press.hal();
 assert.equal(Object.keys(bot.picks).length,47);
 for(const g of games.slice(1))assert.ok(sides(g,bot.picks).includes(bot.picks[g.id]));
 assert.equal(press.status({wins:[0,0]},false),'Unverified');
 assert.equal(press.status({wins:[0,0],best:2},false),'Eliminated');
 assert.equal(press.status({wins:[0,0],best:1},false),'Alive');
});
test('reports escape names and leave cards untouched',()=>{
 const s=league.demo();s.rows[2].name='<img onerror=alert(1)>';
 const list=league.rank(s.rows,s.winners,null),original=JSON.stringify(s);
 for(const view of ['herald','cabinet','survival','analytics','replay']){
  assert.doesNotMatch(press.paint(view,s,list),/<img|undefined|NaN/);
 }
 assert.equal(JSON.stringify(s),original);
});
test('achievements skip void games and require linked titles',()=>{
 const s=league.demo();
 s.winners={...s.rows[0].picks,4:'VOID'};
 delete s.rows[0].picks[5];s.honours={titles:1};s.n=1;s.rows[0].place=1;
 const rows=press.culture(s.rows,s.winners);
 const badges=press.awards(s,rows,rows[0]).filter(x=>x[3]).map(x=>x[1]);
 for(const b of ['The Oracle','The GOAT'])assert.ok(badges.includes(b),b);
 assert.equal(rows[0].hit,45);
 assert.equal(press.culture([rows[0]],s.winners)[0].lone.length,0);
});
