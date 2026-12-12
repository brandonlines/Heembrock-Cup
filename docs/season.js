// 2026–27. Times in eastern standard time. An integer advances the pick from that game.
const DEADLINE = '2026-12-18T16:00:00.000Z';
const SEASON = '2026-27-v2';
const slate = [
['12-12','12:00','ABC','Celebration Bowl','Atlanta, GA','South Carolina State','Prairie View A&M'],
['12-15','17:30','ESPN','Salute to Veterans Bowl','Montgomery, AL','Kennesaw State','Tulsa'],
['12-15','21:00','ESPN','Frisco Football Classic','Frisco, TX','North Texas','Buffalo'],
['12-16','19:30','CBSSN','San Juan Bowl','Puerto Rico','Fresno State','South Alabama'],
['12-18','11:00','ESPN','Boca Raton Bowl','Boca Raton, FL','UConn','Florida Atlantic'],
['12-18','14:30','ESPN','Gasparilla Bowl','Tampa, FL','13 Alabama','Cincinnati'],
['12-18','20:00','ESPN','CFP First Round','Provo, UT','9 Indiana','8 BYU','First round'],
['12-19','12:00','ABC / ESPN','CFP First Round','Knoxville, TN','11 Iowa','6 Tennessee','First round'],
['12-19','15:30','TNT / truTV / HBO Max','CFP First Round','Austin, TX','12 Boise State','5 Texas','First round'],
['12-19','19:30','TNT / truTV / HBO Max','CFP First Round','Miami Gardens, FL','10 Texas Tech','7 Miami','First round'],
['12-21','11:00','ESPN','Myrtle Beach Bowl','Myrtle Beach, SC','Appalachian State','Middle Tennessee'],
['12-21','14:30','ESPN','Famous Idaho Potato Bowl','Boise, ID','Western Michigan','Texas State'],
['12-22','13:30','ESPN','Puerto Rico Bowl','Puerto Rico','Miami (Ohio)','Delaware'],
['12-22','17:00','ESPN','Cure Bowl','Orlando, FL','Toledo','Georgia Southern'],
['12-22','20:30','ESPN','Independence Bowl','Shreveport, LA','Arizona State','22 Washington'],
['12-23','14:00','ESPN','New Orleans Bowl','New Orleans, LA','Jacksonville State','Louisiana'],
['12-23','17:30','ESPN','Armed Forces Bowl','Fort Worth, TX','UTSA','Air Force'],
['12-23','19:30','CW','Poinsettia Bowl','San Diego, CA','Stanford','Oregon State'],
['12-23','21:00','ESPN','Frisco Bowl','Frisco, TX','Liberty','New Mexico'],
['12-24','14:30','ESPN','New Mexico Bowl','Albuquerque, NM','Wyoming','Tulane'],
['12-24','19:00','ESPN','Hawai’i Bowl','Honolulu, HI','UNLV','San Diego State'],
['12-26','12:00','ABC','Pinstripe Bowl','Bronx, NY','Virginia','Northwestern'],
['12-26','14:00','ESPN','Fenway Bowl','Boston, MA','Pittsburgh','JMU'],
['12-26','15:30','ABC','Duke’s Mayo Bowl','Charlotte, NC','North Carolina','Illinois'],
['12-26','17:30','ESPN','68 Ventures Bowl','Mobile, AL','Marshall','Central Michigan'],
['12-26','19:30','ABC','Cactus Bowl','Tempe, AZ','Minnesota','UCF'],
['12-28','14:00','ESPN','Military Bowl','Annapolis, MD','Virginia Tech','Army'],
['12-28','17:00','CW','Holiday Bowl','San Diego, CA','Duke','16 Arizona'],
['12-29','14:00','ESPN','Birmingham Bowl','Birmingham, AL','East Carolina','South Carolina'],
['12-29','17:30','ESPN','Pop-Tarts Bowl','Orlando, FL','Clemson','Oklahoma State'],
['12-29','21:00','ESPN','Alamo Bowl','San Antonio, TX','18 Houston','17 Oregon'],
['12-30','11:30','ESPN','Gator Bowl','Jacksonville, FL','Louisville','23 Auburn'],
['12-30','15:00','ESPN','Music City Bowl','Nashville, TN','Penn State','24 Kentucky'],
['12-30','19:30','TNT / truTV / HBO Max','Fiesta Bowl','Glendale, AZ','2 Utah',10,'Quarterfinal'],
['12-31','12:00','ESPN','ReliaQuest Bowl','Tampa, FL','19 Florida','Nebraska'],
['12-31','14:00','CBS','Sun Bowl','El Paso, TX','SMU','15 UCLA'],
['12-31','15:45','ESPN','Las Vegas Bowl','Las Vegas, NV','12 USC','21 Ole Miss'],
['12-31','19:30','ESPN','Texas Bowl','Houston, TX','Baylor','Missouri'],
['01-01','12:00','','Cotton Bowl','Arlington, TX','3 Notre Dame',8,'Quarterfinal'],
['01-01','16:00','','Peach Bowl','Atlanta, GA','1 Georgia',7,'Quarterfinal'],
['01-01','20:00','','Rose Bowl','Pasadena, CA','4 Wake Forest',9,'Quarterfinal'],
['01-02','12:00','ABC','Citrus Bowl','Orlando, FL','14 Oklahoma','25 Wisconsin'],
['01-02','15:30','ABC','First Responder Bowl','Dallas, TX','Memphis','Louisiana Tech'],
['01-02','16:30','CW','Arizona Bowl','Tucson, AZ','Ohio','North Dakota State'],
['01-02','19:30','ABC','Liberty Bowl','Memphis, TN','Iowa State','LSU'],
['01-14','19:30','TNT / truTV / HBO Max','Orange Bowl','Miami Gardens, FL',41,40,'Semifinal'],
['01-15','19:30','ABC / ESPN','Sugar Bowl','New Orleans, LA',39,34,'Semifinal'],
['01-25','19:30','ABC','National Championship','Allegiant Stadium, Las Vegas, NV',46,47,'Championship']
];
const games = slate.map(([day,time,tv,title,city,a,b,round],i)=>({
 id:i+1,day:(day.startsWith('12')?'2026-':'2027-')+day,time,tv,title,city,round,
 sides:[a,b].map(t=>typeof t==='number'?t:t.replace(/^\d+ /,'')),
 ranks:[a,b].map(t=>typeof t==='string'?Number(t.match(/^\d+/)?.[0])||0:0)
}));
const sides=(g,p)=>g.sides.map(t=>typeof t==='number'?(p[t]==='VOID'?null:p[t]||null):t);
const hasTie=t=>Number.isInteger(t)&&t>=0&&t<=300;
function cleanPicks(input={},results=false){
 const p={};
 for(const g of games){
  const v=input?.[g.id], opts=sides(g,p);
  if(v && ((opts.every(Boolean)&&opts.includes(v)) || (results&&v==='VOID'&&!games.some(x=>x.sides.includes(g.id)))))p[g.id]=v;
 }
 return p;
}
function initials(name){
 return String(name).trim().split(/\s+/).filter(Boolean).map(x=>Array.from(x)[0].toUpperCase()).filter(x=>/^\p{L}$/u.test(x)).slice(0,3).join('.')+'.';
}
const kickoff=g=>Date.parse(g.day+'T'+g.time+':00-05:00');
const openGame=(g,when)=>g.id!==1 && when<kickoff(g);
function points(g,when,pick,winner){
 if(winner==='VOID')return 0;
 if(g.id===1)return 1;
 const correct=when<kickoff(g)&&!!pick&&pick===winner;
 if(g.id===2||g.id===3)return correct?2:1;
 return correct?1:0;
}
function eligibleDraft(input,when,official){
 const draft={}, resolved={};
 for(const g of games){
  if(!openGame(g,when)){
   if(official[g.id])resolved[g.id]=official[g.id];
   continue;
  }
  const teams=sides(g,resolved), pick=input[g.id];
  if(pick && teams.every(Boolean)&&teams.includes(pick)){
   resolved[g.id]=draft[g.id]=pick;
  }
 }
 return draft;
}
