const fs=require('fs'),vm=require('vm');const c={window:{},console,document:{addEventListener(){},querySelector(){return null}},localStorage:{getItem(){return null}}};c.window=c;vm.createContext(c);
let src='';for(const f of ['data.js','data-qxeen.js','figures.js','library.js'])src+=fs.readFileSync(f,'utf8')+'\n';
src+=';globalThis.__o={P,FN:window.FIG_NAMES,LIB:typeof LIB!=="undefined"?LIB:null,PC:typeof PAT_CATS!=="undefined"?PAT_CATS:null,K:DAYS_KING,Q:DAYS_QXEEN};';
try{vm.runInContext(src,c)}catch(e){console.log('ERR',e.message)}
const o=c.__o;if(o){const by={};for(const n in o.FN)(by[o.FN[n]]??=[]).push(n);console.log(Object.keys(o.P).length);for(const k in o.P){const p=o.P[k];console.log(k,'|',(p.cats||[]).join(','),'|',(p.props||[]).map(x=>Array.isArray(x)?x[0]:x.k||x.t||JSON.stringify(x).slice(0,30)).join(','),'|',p.tempo,'|',(p.ph||[]).join('/'),'|',(by[k]||[]).join('; '))}}
