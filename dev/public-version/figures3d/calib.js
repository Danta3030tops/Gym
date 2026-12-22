const fs=require('fs'),vm=require('vm');const c={console,Float32Array,Math,Object,Array};vm.createContext(c);
vm.runInContext(fs.readFileSync('person3d.js','utf8')+'\n'+fs.readFileSync('moves.js','utf8')+'\nglobalThis.X={Rig,MOVES,STAND,mixP,V};',c);const {Rig,MOVES,STAND,mixP}=c.X;const out={};
for(const s of 'ab'){const H=JSON.parse(fs.readFileSync('person-'+s+'.json'));const R=new Rig(H);const go=(n,p)=>{R.pose(p);(out[s]??={})[n]=[...R.out];};
 const M=MOVES.pullup;go('arm',M.fix(mixP(M.A,M.B,0),0,R));const Q=MOVES.squat;go('leg',Q.fix(mixP(Q.A,Q.B,1),1,R));const K=MOVES.curl;go('elb',K.fix(mixP(K.A,K.B,1),1,R));out[s].bones=H.bones;}
fs.writeFileSync('calib.json',JSON.stringify(out));
