import type { Biz } from './types';

export const CAT: Record<string, string> = {'Ujë & rrymë':'#3b7fb0','Infrastrukturë':'#b26a2e','Komuna':'#5b4b8a','Mjedis':'#3a7d44','Arsim':'#9b3d5a'};
export const ECOL: Record<string, string> = {'Festë':'#8c2f39','Muzikë':'#1f2a44','Sport':'#141416','Të rinj':'#2f5d62','Art':'#4d4170','Vullnetarizëm':'#3a5a40'};
export const BC: Record<string, string> = {'Restorante':'#8c2f39','Kafene':'#6b4226','Farmaci':'#3a7d44','Shëndetësi':'#2f5d62','Mjeshtër':'#1f2a44','Servise':'#3d3d42','Dyqane':'#4d4170','Ushqim':'#a0632b','Sport':'#7a3b5c'};
export const STEPS = ['E pranuar','Në proces','E zgjidhur'] as const;
export const RS: Record<string, string> = {'E pranuar':'#5a6fd8','Në proces':'#d4a017','E zgjidhur':'#2f9e6e'};
export const RCAT = [{k:'Rrugë & trotuare',i:'road',t:'#5a6fd8'},{k:'Ndriçim publik',i:'bulb',t:'#f59e0b'},{k:'Mbeturina',i:'trash',t:'#10b981'},{k:'Ujë & kanalizim',i:'drop',t:'#0ea5e9'},{k:'Parqe & gjelbërim',i:'tree',t:'#16a34a'},{k:'Trafik & sinjalistikë',i:'sign',t:'#ef4444'},{k:'Tjetër',i:'dots',t:'#64748b'}];
export const rcat = (k: string) => RCAT.find(x => x.k === k) || RCAT[RCAT.length - 1];

export const BIZ: Biz[] = [
 {n:'Restorant Ura',c:'Restorante',a:'Qendër',h:'08:00–23:00',p:1,d:'Gatime tradicionale dhe pica në furrë me dru.'},
 {n:'Farmacia Kujdesi',c:'Farmaci',a:'Afër stacionit të trenit',h:'07:00–22:00',p:1,d:'Barna, kozmetikë dhe matje falas e tensionit.'},
 {n:'Klinika Dentare Buzëqeshja',c:'Shëndetësi',a:'Qendër',h:'09:00–19:00',p:1,d:'Kontrolle, pastrim dhe ortodonci për të rritur e fëmijë.'},
 {n:'Kafe Stacioni',c:'Kafene',a:'Afër stacionit të trenit',h:'07:00–24:00',d:'Kafe, ëmbëlsira dhe Wi-Fi për punë.'},
 {n:'Auto Servisi Shpejt',c:'Servise',a:'Rruga për Prishtinë',h:'08:00–18:00',d:'Ndërrim vaji, goma dhe diagnostikim.'},
 {n:'Elektro Drita',c:'Mjeshtër',a:'Vjen në shtëpi',h:'08:00–20:00',d:'Elektricist për instalime dhe riparime.'},
 {n:'Hidro Servis',c:'Mjeshtër',a:'Vjen në shtëpi',h:'0–24',d:'Hidraulik për riparime urgjente.'},
 {n:'Furra Buka e Mirë',c:'Ushqim',a:'Lagjet jugore',h:'06:00–21:00',d:'Bukë e freskët, pite dhe byrek çdo mëngjes.'},
 {n:'Libraria Faqja',c:'Dyqane',a:'Qendër',h:'09:00–20:00',d:'Libra, mjete shkollore dhe shtypje.'},
 {n:'Farmacia Shëndeti',c:'Farmaci',a:'Rruga për Shkup',h:'08:00–21:00',d:'Barna dhe produkte për fëmijë.'},
 {n:'Palestra Forma',c:'Sport',a:'Qendër',h:'07:00–23:00',p:1,d:'Fitnes, grupe aerobie dhe trajner personal.'},
 {n:'Restorant Lisi',c:'Restorante',a:'Rruga për Shkup',h:'10:00–23:00',d:'Mish në skarë dhe ambient për familje.'}
];
const BLOC: Record<string, [number, number]> = {'Restorant Ura':[42.3706,21.1560],'Farmacia Kujdesi':[42.3702,21.1497],'Klinika Dentare Buzëqeshja':[42.3715,21.1549],'Kafe Stacioni':[42.3699,21.1490],'Auto Servisi Shpejt':[42.3790,21.1585],'Furra Buka e Mirë':[42.3640,21.1560],'Libraria Faqja':[42.3710,21.1565],'Farmacia Shëndeti':[42.3660,21.1500],'Palestra Forma':[42.3720,21.1540],'Restorant Lisi':[42.3655,21.1495]};
BIZ.forEach(b => { const c = BLOC[b.n]; if (c) { b.lat = c[0]; b.lng = c[1]; } });
const xmlE=(s: string)=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'} as Record<string,string>)[c]);
const shopSVG=(n: string,col: string)=>{let st='',sc='';for(let k=0;k<13;k++){st+=`<rect x='${60+k*40}' y='110' width='40' height='30' fill='${k%2?'#fff':col}'/>`;sc+=`<circle cx='${80+k*40}' cy='140' r='20' fill='${k%2?'#fff':col}'/>`}
 return "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 640 420'>"+`<rect width='640' height='420' fill='#e7e2d8'/><rect y='336' width='640' height='84' fill='#b9b2a5'/><rect y='336' width='640' height='6' fill='#a49c8e'/><rect x='60' y='36' width='520' height='300' fill='#f4efe6'/><rect x='60' y='36' width='520' height='74' fill='#1d1d20'/><text x='320' y='84' text-anchor='middle' font-family='Georgia,serif' font-size='${n.length>18?26:32}' fill='#e9d9b8'>${xmlE(n)}</text>${st}${sc}<rect x='92' y='172' width='200' height='150' rx='4' fill='#2b3a44'/><path d='M100 180h60l-40 134h-20z' fill='#ffffff' opacity='.14'/><rect x='92' y='172' width='200' height='150' rx='4' fill='none' stroke='#1d1d20' stroke-width='6'/><rect x='330' y='172' width='90' height='164' fill='#1d1d20'/><rect x='338' y='180' width='74' height='148' fill='#3a4a55'/><circle cx='402' cy='258' r='4' fill='#e9d9b8'/><rect x='446' y='172' width='110' height='150' rx='4' fill='#2b3a44'/><rect x='446' y='172' width='110' height='150' rx='4' fill='none' stroke='#1d1d20' stroke-width='6'/><g fill='#f5d98a' opacity='.85'><circle cx='140' cy='242' r='10'/><circle cx='230' cy='232' r='8'/><circle cx='500' cy='242' r='9'/></g><rect x='298' y='300' width='22' height='36' rx='4' fill='#6b4f35'/><circle cx='309' cy='292' r='18' fill='#3a6b45'/><rect x='570' y='300' width='22' height='36' rx='4' fill='#6b4f35'/><circle cx='581' cy='292' r='18' fill='#3a6b45'/></svg>`};
const inSVG=(col: string)=>"<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 640 420'>"+`<rect width='640' height='420' fill='#efe8dc'/><rect y='300' width='640' height='120' fill='#c9b79c'/><path d='M0 300h640' stroke='#b29f82' stroke-width='4'/><rect x='40' y='60' width='240' height='14' fill='#8a6a4a'/><rect x='40' y='130' width='240' height='14' fill='#8a6a4a'/><g fill='${col}'><rect x='52' y='30' width='26' height='30' rx='3'/><rect x='88' y='38' width='20' height='22' rx='3'/><rect x='120' y='26' width='30' height='34' rx='3'/><rect x='60' y='100' width='22' height='30' rx='3'/><rect x='96' y='94' width='34' height='36' rx='3'/><rect x='150' y='104' width='24' height='26' rx='3'/><rect x='200' y='98' width='28' height='32' rx='3'/></g><rect x='330' y='200' width='260' height='100' rx='6' fill='${col}'/><rect x='320' y='190' width='280' height='16' rx='4' fill='#2b2b2e'/><path d='M420 0v70M520 0v90' stroke='#2b2b2e' stroke-width='3'/><g fill='#f5d98a'><path d='M400 70h40l-8 22h-24z'/><path d='M500 90h40l-8 22h-24z'/></g><circle cx='420' cy='100' r='40' fill='#f5d98a' opacity='.18'/><circle cx='520' cy='120' r='40' fill='#f5d98a' opacity='.18'/><g fill='#6b4f35'><rect x='90' y='250' width='110' height='10' rx='3'/><rect x='100' y='260' width='8' height='60'/><rect x='182' y='260' width='8' height='60'/></g></svg>`;
const bizPhC: Record<number, string[]> = {};
export const bizPh = (i: number) => bizPhC[i] || (bizPhC[i] = [shopSVG(BIZ[i].n, BC[BIZ[i].c]), inSVG(BC[BIZ[i].c])].map(s => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s)));
export const openNow = (h: string) => {
  if (h === '0–24') return true;
  const m = h.match(/(\d+):(\d+)–(\d+):(\d+)/); if (!m) return null;
  const n = new Date(), t = n.getHours() * 60 + n.getMinutes(), a = +m[1] * 60 + +m[2], b = +m[3] * 60 + +m[4];
  return b > a ? t >= a && t < b : t >= a || t < b;
};

export const GUIDES = [
  {id:'g1',t:'Certifikatë lindjeje ose vendbanimi',p:[['Online','përmes platformës eKosova, me llogarinë tënde personale.'],['Në sportel','në Zyrën e Gjendjes Civile të komunës, me letërnjoftim.']]},
  {id:'g2',t:'Regjistrimi i një biznesi',p:[['Ku','në Agjencinë e Regjistrimit të Bizneseve (ARBK) ose në qendrën komunale për regjistrimin e bizneseve.'],['Të duhet','letërnjoftimi, emri i biznesit dhe adresa e veprimtarisë.']]},
  {id:'g3',t:'Tatimi në pronë',p:[['Si funksionon','komuna dërgon faturën çdo vit; pagesa bëhet në bankë ose online.'],['Për gabime në faturë','drejtohu Drejtorisë së Financave në komunë.']]},
  {id:'g4',t:'Leje ndërtimi',p:[['Ku','në Drejtorinë e Urbanizmit të komunës.'],['Përgatit','dokumentet e pronës dhe projektin nga një zyrë e licencuar.']]},
  {id:'g5',t:'Ankesë për ujin, rrymën ose mbeturinat',p:[['Për shërbimin në shtëpi','kontakto drejtpërdrejt kompaninë që ta ofron shërbimin.'],['Për hapësirat publike','përdor formularin «Lajmëro problem» në këtë faqe.']]},
];
export const EMERGENCY = [['Emergjenca e përgjithshme','112'],['Policia','192'],['Zjarrfikësit','193'],['Ndihma e shpejtë','194']];
export const PRICES: Record<string, number> = { Bronz: 10, Argjend: 20, Ari: 30 };
