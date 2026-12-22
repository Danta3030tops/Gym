const fs=require('fs'),vm=require('vm');const c={window:{},document:{},console,localStorage:{getItem(){return null}}};c.window=c;vm.createContext(c);
for(const f of ['data.js','data-qxeen.js','figures.js','library.js'])vm.runInContext(fs.readFileSync(f,'utf8').replace(/^(const|let) /gm,'var '),c,{filename:f});
const by={};const add=(n,p)=>{if(!n)return;(by[p]=by[p]||new Set()).add(n)};
const names=new Set();const walk=o=>{if(Array.isArray(o))o.forEach(walk);else if(o&&typeof o==='object'){const n=o.n||o.name;if(typeof n==='string'&&(o.p||o.pat||o.fig||o.t||o.reps||o.sets||o.m||o.cat))names.add(n+'\u0001'+(o.p||o.pat||''));Object.values(o).forEach(walk)}};
for(const k of Object.keys(c)){if(['window','document','console','localStorage','P'].includes(k))continue;try{walk(c[k])}catch(e){}}
for(const s of names){const [n,p]=s.split('\u0001');let q=p;try{q=c.figFor?c.figFor(n,p):p}catch(e){}add(n,typeof q==='string'?q:p)}
for(const k of Object.keys(by).sort())console.log(k+': '+[...by[k]].join(' | '));
