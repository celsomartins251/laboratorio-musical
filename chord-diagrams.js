/* Laboratório Musical — diagramas de acordes v1
   Shapes de seis cordas: Open Guitar Chords; adaptação de sete cordas e posições calculadas localmente.
   Baixo: tríades em fundamental, primeira e segunda inversões. */
(function(){
'use strict';
var DB_URL='https://openguitarchords.com/data/chords.json';
var CACHE_KEY='lm.open-guitar-chords.v1';
var DB=null, DB_PROMISE=null, LAST_CHORD=null, SHAPE_CACHE={};
var TUN6=[40,45,50,55,59,64];
var TUN7=[36,40,45,50,55,59,64];
var TUN_BASS=[28,33,38,43];
var NOTE_NAMES=['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];

var style=document.createElement('style');
style.textContent=[
'.lm-shapes{display:flex;gap:10px;overflow-x:auto;padding:8px 2px 14px;scroll-snap-type:x mandatory;-webkit-overflow-scrolling:touch}',
'.lm-shape-card{flex:0 0 226px;min-width:226px;border:1px solid var(--edge);border-radius:18px;background:var(--glass);padding:10px;scroll-snap-align:start}',
'.lm-shape-head{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:13px;font-weight:700;margin-bottom:5px}',
'.lm-shape-meta{font-size:11px;color:var(--mut);font-weight:500}',
'.lm-shape-card svg{display:block;width:100%;height:auto;max-height:210px;color:var(--fg)}',
'.lm-db-note{font-size:11px;color:var(--mut);line-height:1.4;padding:4px 6px 10px}',
'.lm-db-note a{color:var(--ac);text-decoration:underline}',
'.lm-inversions{display:flex;gap:7px;flex-wrap:wrap;justify-content:center;margin:10px 0}',
'.lm-chord-select{display:flex;gap:7px;justify-content:center;flex-wrap:wrap;margin:10px 0 12px}',
'.lm-chord-select button{border:1px solid var(--edge);border-radius:12px;padding:8px 12px;background:var(--glass);color:var(--fg);font-size:13px;font-weight:700;min-width:82px}',
'.lm-chord-select button.on{background:var(--ac);color:var(--bg);border-color:var(--ac)}',
'.lm-inversions button{border:1px solid var(--edge);border-radius:99px;padding:8px 12px;background:var(--glass);font-size:13px;font-weight:700;color:var(--fg)}',
'.lm-inversions button.on{background:var(--ac);color:var(--bg);border-color:var(--ac)}',
'.lm-bass-diagram{width:100%;overflow-x:auto;padding:4px 0}',
'.lm-bass-diagram svg{display:block;width:100%;min-width:300px;height:auto}',
'.lm-bass-caption{text-align:center;color:var(--mut);font-size:12px;margin:5px 0 12px}',
'.lm-diag-status{padding:14px 8px;text-align:center;color:var(--mut);font-size:13px}'
].join('\n');
document.head.appendChild(style);

function pcSet(values){
 var a=[]; values.forEach(function(v){if(a.indexOf(v)<0)a.push(v);});a.sort(function(x,y){return x-y;});return a;
}
function chordPcs(p){
 var ints=chordIntervals(p),out=ints.map(function(i){return mod12(p.root+i);});
 if(p.bass!=null)out.push(p.bass);
 return pcSet(out);
}
function notePcs(notes){
 if(!Array.isArray(notes))return [];
 var out=[];
 notes.forEach(function(n){try{out.push(rootPc(String(n)));}catch(e){}});
 return pcSet(out);
}
function sameSet(a,b){
 if(a.length!==b.length)return false;
 for(var i=0;i<a.length;i++)if(a[i]!==b[i])return false;
 return true;
}
function normalizeFrets(a){
 if(!Array.isArray(a))return null;
 return a.map(function(v){if(v===null||v===undefined||v==='x'||v==='X')return -1;var n=Number(v);return Number.isFinite(n)?n:-1;});
}
function readCache(){
 try{
  var c=JSON.parse(localStorage.getItem(CACHE_KEY)||'null');
  if(c&&Array.isArray(c.chords)){DB=c.chords;return true;}
 }catch(e){}
 return false;
}
function loadDb(){
 if(DB)return Promise.resolve(DB);
 if(DB_PROMISE)return DB_PROMISE;
 readCache();
 DB_PROMISE=fetch(DB_URL,{cache:'force-cache'}).then(function(res){
  if(!res.ok)throw new Error('HTTP '+res.status);
  return res.json();
 }).then(function(data){
  var rows=Array.isArray(data)?data:(Array.isArray(data.chords)?data.chords:Object.values(data.chords||{}));
  if(!rows.length)throw new Error('Banco vazio');
  DB=rows;SHAPE_CACHE={};
  try{localStorage.setItem(CACHE_KEY,JSON.stringify({saved:Date.now(),chords:rows}));}catch(e){}
  return DB;
 }).catch(function(){
  if(DB)return DB;
  readCache();
  return DB||[];
 });
 return DB_PROMISE;
}
function sourceShapes(chord){
 var p=parseChord(chord);
 if(!p||p.nc||p.bass!=null||!DB)return [];
 var wanted=chordPcs(p),out=[],seen={};
 DB.forEach(function(entry){
  var root;
  try{root=rootPc(String(entry.root||''));}catch(e){root=-1;}
  if(root!==p.root)return;
  var notes=notePcs(entry.notes);
  if(!sameSet(notes,wanted))return;
  var candidates=[];
  if(Array.isArray(entry.voicings))candidates=candidates.concat(entry.voicings);
  if(entry.frets)candidates.unshift(entry);
  candidates.forEach(function(v){
   var frets=normalizeFrets(v.frets);
   if(!frets||frets.length!==6)return;
   var key=frets.join(',');
   if(seen[key])return;
   seen[key]=true;
   out.push({frets:frets,fingers:Array.isArray(v.fingers)?v.fingers.slice():[],barres:Array.isArray(v.barres)?v.barres:[],baseFret:Number(v.baseFret)||Number(entry.baseFret)||1,difficulty:Number(entry.difficulty)||3,source:'Open Guitar Chords'});
  });
 });
 out.sort(function(a,b){return a.difficulty-b.difficulty||a.baseFret-b.baseFret;});
 return out.slice(0,3);
}
function generatedShapes(chord,seven){
 var p=parseChord(chord);
 if(!p||p.nc)return [];
 var tun=seven?TUN7:TUN6,ns=tun.length,o=qInfo(p.q);
 var intervals=chordIntervals(p),allowed={};
 intervals.forEach(function(i){allowed[mod12(p.root+i)]=true;});
 if(p.bass!=null)allowed[p.bass]=true;
 var required=chordPcs(p);
 if(o.third!=null)required.push(mod12(p.root+o.third));
 else if(o.sus)required.push(mod12(p.root+5));
 if(o.seventh!=null)required.push(mod12(p.root+o.seventh));
 var adds=Array.isArray(o.add)?o.add.map(function(i){return mod12(p.root+i);}):[];
 if(adds.length<=2)required=required.concat(adds);
 required=pcSet(required);
 var bassPc=p.bass!=null?p.bass:p.root;
 var found=[],seen={};
 for(var base=1;base<=12;base++){
  var opts=tun.map(function(open){
   var a=[-1];
   for(var f=0;f<=base+4;f++){
    if((f===0&&base===1)||(f>=base&&f<=base+4)){
     if(allowed[mod12(open+f)])a.push(f);
    }
   }
   return a;
  });
  var cur=new Array(ns).fill(-1);
  function rec(si){
   if(si===ns){
    var pitches=[],pcs=[];
    for(var z=0;z<ns;z++)if(cur[z]>=0){pitches.push(tun[z]+cur[z]);pcs.push(mod12(tun[z]+cur[z]));}
    if(pitches.length<4)return;
    var minPitch=Math.min.apply(null,pitches);
    if(mod12(minPitch)!==bassPc)return;
    var set=pcSet(pcs);
    for(var r=0;r<required.length;r++)if(set.indexOf(required[r])<0)return;
    var key=cur.join(',');
    if(seen[key])return;
    seen[key]=true;
    var positive=cur.filter(function(f){return f>0;});
    var span=positive.length?Math.max.apply(null,positive)-Math.min.apply(null,positive):0;
    var sum=positive.reduce(function(a,b){return a+b;},0);
    var openCount=cur.filter(function(f){return f===0;}).length;
    var score=pitches.length*2+required.length*3+openCount*1.2-span*1.4-sum*.045-base*.025;
    found.push({frets:cur.slice(),fingers:[],barres:[],baseFret:base,score:score,source:'Posição calculada'});
    return;
   }
   for(var j=0;j<opts[si].length;j++){
    cur[si]=opts[si][j];
    rec(si+1);
   }
   cur[si]=-1;
  }
  rec(0);
 }
 found.sort(function(a,b){return b.score-a.score;});
 return found.slice(0,3);
}
function allShapes(chord,seven){
 var cacheKey=(seven?'7|':'6|')+chord;if(SHAPE_CACHE[cacheKey])return SHAPE_CACHE[cacheKey];
 var p=parseChord(chord);
 var source=sourceShapes(chord),out=[];
 if(!seven)out=source.slice();
 else{
  source.forEach(function(s){
   var bassPc=p.bass!=null?p.bass:p.root,lowFret=mod12(bassPc),positive=s.frets.filter(function(f){return f>0;});
   var min=positive.length?Math.min.apply(null,positive):1,max=positive.length?Math.max.apply(null,positive):1;
   var newMin=lowFret>0?Math.min(min,lowFret):min;
   var useLow=(lowFret===0&&max<=5)||(lowFret>0&&max-newMin<=4);
   var base=useLow?(newMin<=1?1:newMin):(s.baseFret||1);
   out.push({frets:[useLow?lowFret:-1].concat(s.frets),fingers:[0].concat(s.fingers||[]),barres:s.barres||[],baseFret:base,difficulty:s.difficulty,source:s.source+' • 7 cordas'});
  });
 }
 if(out.length<3){
  var generated=generatedShapes(chord,seven);
  generated.forEach(function(s){
   var key=s.frets.join(',');
   if(!out.some(function(x){return x.frets.join(',')===key;}))out.push(s);
  });
 }
 if(!out.length){
  var fallback=findShape(chord,'guitar');
  if(fallback){
   var f=seven?[mod12((p.bass!=null?p.bass:p.root))].concat(fallback):fallback;
   out.push({frets:f,fingers:[],barres:[],baseFret:1,source:'Posição calculada'});
  }
 }
 SHAPE_CACHE[cacheKey]=out.slice(0,3);return SHAPE_CACHE[cacheKey];
}
function svgFretShape(shape,seven){
 var frets=shape.frets,ns=frets.length,W=seven?250:226,H=218,x0=26,x1=W-22,y0=43,fh=30;
 var positive=frets.filter(function(f){return f>0;}),minF=positive.length?Math.min.apply(null,positive):1;
 var start=Number(shape.baseFret)|| (minF>2?minF:1);
 if(minF>1&&start===1)start=minF;
 var gx=function(i){return x0+i*(x1-x0)/(ns-1);};
 var s='<svg viewBox="0 0 '+W+' '+H+'" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Diagrama de acorde '+ns+' cordas">';
 var stringNames=seven?['C','E','A','D','G','B','E']:['E','A','D','G','B','E'];
 for(var i=0;i<ns;i++){s+='<line x1="'+gx(i)+'" y1="'+y0+'" x2="'+gx(i)+'" y2="'+(y0+fh*5)+'" stroke="currentColor" stroke-width="1.6"/><text x="'+gx(i)+'" y="'+(y0-26)+'" text-anchor="middle" font-size="10" fill="currentColor">'+stringNames[i]+'</text>';}
 for(var j=0;j<=5;j++)s+='<line x1="'+x0+'" y1="'+(y0+j*fh)+'" x2="'+x1+'" y2="'+(y0+j*fh)+'" stroke="currentColor" stroke-width="'+(j===0&&start===1?4:1.2)+'"/>';
 if(start>1)s+='<text x="'+(x1+2)+'" y="'+(y0+12)+'" font-size="12" fill="currentColor">'+start+'ª casa</text>';
 (shape.barres||[]).forEach(function(bar){var fret=Number(bar.fret),from=Number(bar.from),to=Number(bar.to);if(!fret||!Number.isFinite(from)||!Number.isFinite(to))return;var y=y0+(fret-start+.5)*fh;s+='<line x1="'+gx(from)+'" y1="'+y+'" x2="'+gx(to)+'" y2="'+y+'" stroke="var(--ac)" stroke-width="13" stroke-linecap="round" opacity=".95"/>';});
 frets.forEach(function(f,i){
  var x=gx(i),finger=Number((shape.fingers||[])[i]||0);
  if(f<0)s+='<text x="'+x+'" y="'+(y0-11)+'" text-anchor="middle" font-size="16" fill="currentColor">×</text>';
  else if(f===0)s+='<circle cx="'+x+'" cy="'+(y0-15)+'" r="5" fill="none" stroke="currentColor" stroke-width="1.7"/>';
  else{
   var y=y0+(f-start+.5)*fh;
   s+='<circle cx="'+x+'" cy="'+y+'" r="10" fill="var(--ac)" stroke="none"/>';
   if(finger>0)s+='<text x="'+x+'" y="'+(y+4)+'" text-anchor="middle" font-size="10" font-weight="800" fill="var(--bg)">'+finger+'</text>';
  }
 });
 return s+'</svg>';
}
function bassVoicing(chord,inversion){
 var p=parseChord(chord),o=qInfo(p.q);
 var third=o.third==null?5:o.third,fifth=o.fifth==null?7:o.fifth;
 var triad=[p.root,mod12(p.root+third),mod12(p.root+fifth)];
 var target=triad[inversion],best=null,bestScore=1e9;
 function rec(nextString,chosen){
  if(chosen.length===3){
   var pcs=pcSet(chosen.map(function(n){return mod12(n.pitch);}));
   if(!sameSet(pcs,pcSet(triad))||mod12(chosen[0].pitch)!==target)return;
   var frets=chosen.map(function(n){return n.fret;}),span=Math.max.apply(null,frets)-Math.min.apply(null,frets);
   var score=span*1.5+frets.reduce(function(a,b){return a+b;},0)*.04;
   if(score<bestScore){bestScore=score;best=chosen.slice();}
   return;
  }
  for(var st=nextString;st<4;st++){
   for(var f=0;f<=12;f++){
    var pitch=TUN_BASS[st]+f,pc=mod12(pitch);
    if(triad.indexOf(pc)<0)continue;
    if(chosen.length&&pitch<=chosen[chosen.length-1].pitch)continue;
    chosen.push({string:st,fret:f,pitch:pitch,pc:pc,role:triad.indexOf(pc)});
    rec(st+1,chosen);
    chosen.pop();
   }
  }
 }
 rec(0,[]);
 return best;
}
function bassSvg(chord,inversion){
 var v=bassVoicing(chord,inversion);
 if(!v)return '<div class="empty">Não foi possível montar esta inversão na região exibida.</div>';
 var W=500,H=184,x0=54,x1=470,fw=(x1-x0)/12,ys=[132,102,72,42],labels=['E','A','D','G'];
 var colors=['var(--ac)','#8fb7ff','#b6b6b6'];
 var s='<svg viewBox="0 0 '+W+' '+H+'" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Tríade no contrabaixo de quatro cordas">';
 ys.forEach(function(y,i){
  s+='<text x="8" y="'+(y+4)+'" font-size="13" fill="currentColor">'+labels[i]+'</text>';
  s+='<line x1="'+x0+'" y1="'+y+'" x2="'+x1+'" y2="'+y+'" stroke="currentColor" stroke-width="2"/>';
 });
 for(var f=0;f<=12;f++){
  var x=x0+f*fw;
  s+='<line x1="'+x+'" y1="28" x2="'+x+'" y2="145" stroke="currentColor" stroke-width="'+(f===0?3:1)+'" opacity=".75"/>';
 }
 [3,5,7,9,12].forEach(function(f){s+='<text x="'+(x0+(f-.5)*fw)+'" y="166" font-size="11" text-anchor="middle" fill="currentColor">'+f+'</text>';});
 v.forEach(function(n){
  var x=n.fret===0?x0-12:x0+(n.fret-.5)*fw,y=ys[n.string],c=colors[n.role];
  s+='<circle cx="'+x+'" cy="'+y+'" r="11" fill="'+c+'" stroke="none"/>';
  s+='<text x="'+x+'" y="'+(y+4)+'" font-size="10" text-anchor="middle" font-weight="800" fill="#101318">'+(n.role===0?'1':n.role===1?'3':'5')+'</text>';
 });
 return s+'</svg>';
}
if(S.diag==='guitar')S.diag='guitar6';else if(S.diag==='piano'||S.diag==='uke')S.diag='off';
function activeBarChords(){
 var bar=(Pl.on&&P.curBar>=0)?P.curBar:((P.curBar>=0)?P.curBar:P.startBar);
 return resolveChords(P.song,bar);
}
function currentChord(index){
 var list=activeBarChords(),ix=index==null?(Number(S.diagChordIndex)||0):Number(index);
 ix=Math.max(0,Math.min(list.length-1,ix));
 S.diagChordIndex=ix;
 return shiftChord(list[ix].c,P.shift,useFlats(P.song.key,P.shift));
}
function chordSelectorHTML(){
 var list=activeBarChords(),count=Math.min(3,list.length),ix=Math.max(0,Math.min(count-1,Number(S.diagChordIndex)||0));
 S.diagChordIndex=ix;
 if(count<=1)return '';
 var html='<div class="lm-chord-select" aria-label="Selecionar cifra do compasso">';
 for(var i=0;i<count;i++){
  var name=shiftChord(list[i].c,P.shift,useFlats(P.song.key,P.shift));
  html+='<button type="button" data-lm-chord="'+i+'" class="'+(ix===i?'on':'')+'">Cifra '+(i+1)+' · '+name+'</button>';
 }
 return html+'</div>';
}
function bindChordSelector(box){
 box.querySelectorAll('[data-lm-chord]').forEach(function(b){
  b.onclick=function(){
   S.diagChordIndex=Number(b.getAttribute('data-lm-chord'));
   saveSoon();
   renderDiagram(currentChord(S.diagChordIndex));
  };
 });
}
function renderDiagram(chord){
 var box=$('#dg-box');if(!box)return;
 LAST_CHORD=chord;
 var p=parseChord(chord);
 var shown=chordHTML(chord,{inst:S.inst,flats:useFlats(P.song.key,P.shift),minorM:S.minorM});
 if(!p||p.nc){box.innerHTML='<div class="empty">Sem acorde para exibir.</div>';return;}
 if(S.diag==='off'){box.innerHTML='<div class="empty">Selecione um instrumento para ver as posições do acorde.</div>';return;}
 if(S.diag==='bass'){
  var inv=Number(S.diagInv)||0;
  var titles=['Fundamental','1ª inversão','2ª inversão'];
  var subtitles=['Fundamental no baixo','Terça no baixo','Quinta no baixo'];
  box.innerHTML=chordSelectorHTML()+'<div class="cnm" style="font-size:32px;color:var(--chart)">'+shown+'</div>'+
   '<div class="lm-inversions">'+titles.map(function(t,i){return '<button type="button" data-lm-inv="'+i+'" class="'+(inv===i?'on':'')+'">'+t+'</button>';}).join('')+'</div>'+
   '<div class="lm-bass-diagram">'+bassSvg(chord,inv)+'</div><div class="lm-bass-caption">'+subtitles[inv]+' · tríade sem extensões</div>';
  bindChordSelector(box);
  box.querySelectorAll('[data-lm-inv]').forEach(function(b){b.onclick=function(){S.diagInv=Number(b.getAttribute('data-lm-inv'));saveSoon();renderDiagram(LAST_CHORD);};});
  return;
 }
 var seven=S.diag==='guitar7';
 var shapes=allShapes(chord,seven);
 if(!shapes.length){box.innerHTML='<div class="empty">Não foi encontrada uma posição válida para este acorde.</div>';return;}
 var title=seven?'Violão de 7 cordas · Dó grave':'Violão de 6 cordas';
 box.innerHTML=chordSelectorHTML()+'<div class="cnm" style="font-size:32px;color:var(--chart)">'+shown+'</div><div class="lm-db-note">'+title+' · deslize para comparar as posições</div>'+
  '<div class="lm-shapes">'+shapes.map(function(sh,i){
   var meta=sh.source||'Posição calculada';
   if(sh.difficulty)meta+=' · dificuldade '+sh.difficulty+'/5';
   return '<div class="lm-shape-card"><div class="lm-shape-head"><span>Posição '+(i+1)+'</span><span class="lm-shape-meta">'+meta+'</span></div>'+svgFretShape(sh,seven)+'</div>';
  }).join('')+'</div>';
 bindChordSelector(box);
}
window.drawDiag=function(chord){renderDiagram(currentChord());};
window.pDiag=function(pin){
 pin.innerHTML='<div class="ptitle" style="font-size:22px">Diagramas de acordes</div><div class="rad">'+[
  ['guitar6','Violão 6 cordas'],['guitar7','Violão 7 cordas · Dó grave'],['bass','Contrabaixo 4 cordas'],['off','OFF']
 ].map(function(d){return '<label><input type="radio" name="dg" value="'+d[0]+'"'+(S.diag===d[0]?' checked':'')+'>'+d[1]+'</label>';}).join('')+'</div><div id="dg-box"></div>'+
 '<div class="lm-db-note">Diagramas de seis cordas: <a href="https://openguitarchords.com/data" target="_blank" rel="noopener">Open Guitar Chords</a>. O violão de sete cordas adapta as posições com a corda Dó grave; as posições adicionais são calculadas pelo aplicativo. O contrabaixo exibe somente tríades e suas inversões.</div>';
 pin.querySelectorAll('input[name="dg"]').forEach(function(r){r.onchange=function(){S.diag=r.value;saveSoon();window.pDiag(pin);};});
 renderDiagram(currentChord());
 if(S.diag==='guitar6'||S.diag==='guitar7'){
  loadDb().then(function(){if($('#dg-box')&&S.diag!=='bass'&&S.diag!=='off'&&LAST_CHORD)renderDiagram(LAST_CHORD);});
 }
};
loadDb();
})();