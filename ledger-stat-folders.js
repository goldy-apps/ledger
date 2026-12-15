/* Ledger statistics: local account-scoped folder metadata; original ledger data and cloud sync unchanged. */
function ledgerFolderCore(){
 const keyFor=scope=>scope+':stat-folders-v1';
 const kindOf=x=>x.kind==='expense'?'expense':'income';
 function clean(value){
  if(value==null)return {folders:[],links:[]};
  if(!Array.isArray(value.folders)||!Array.isArray(value.links))throw Error('Invalid folder data');
  const ids=new Set(),names=new Set();
  const folders=value.folders.map(f=>{
   if(typeof f.id!=='string'||!f.id||ids.has(f.id)||typeof f.name!=='string'||!f.name.trim()||names.has(f.name.trim().toLowerCase())||!['all','income','expense'].includes(f.kind)||!Array.isArray(f.keywords)||!f.keywords.every(k=>typeof k==='string'))throw Error('Invalid folder');
   ids.add(f.id);names.add(f.name.trim().toLowerCase());return f;
  });
  const seen=new Set();const links=value.links.filter(p=>Array.isArray(p)&&p.length===2&&typeof p[0]==='string'&&ids.has(p[1])&&!seen.has(p[0])&&seen.add(p[0]));
  return {folders,links};
 }
 const accepts=(f,x)=>f.kind==='all'||f.kind===kindOf(x);
 const rev=x=>JSON.stringify([x.note||'',x.project||'',kindOf(x)]);
 function match(x,filter,meta){if(filter==='all')return true;if(filter==='income'||filter==='expense')return kindOf(x)===filter;if(filter==='unfiled')return !new Map(meta.links).has(x.id);const f=meta.folders.find(y=>y.id===filter);return !!f&&accepts(f,x)&&new Map(meta.links).get(x.id)===filter}
 function candidates(rows,meta,suggest){const links=new Map(meta.links);return rows.filter(x=>!links.has(x.id)).flatMap(x=>{const targets=meta.folders.filter(f=>accepts(f,x)).map(f=>({id:f.id,name:f.name,aliases:f.keywords}));const result=suggest([x.note,x.project].filter(Boolean).join(' '),targets);return result?[{id:x.id,target:result.target,revision:rev(x),evidence:result.evidence}]:[]})}
 function apply(rows,meta,chosen){const records=new Map(rows.map(x=>[x.id,x])),links=new Map(meta.links),applied=[];for(const p of chosen){const x=records.get(p.id),f=meta.folders.find(y=>y.id===p.target);if(!x||!f||links.has(p.id)||!accepts(f,x)||rev(x)!==p.revision)continue;links.set(p.id,p.target);applied.push(p.id)}return {meta:{folders:meta.folders,links:[...links]},applied}}
 return {keyFor,kindOf,clean,accepts,rev,match,candidates,apply};
}
(function ledgerStatsModule(){
 'use strict';
 const C=ledgerFolderCore();let scope=null,filter='all',lastSignature='',active=null,busy=false,statClock=null,queue=null,lastPage='';
 const allRecords=()=>[...state.jobs,...state.entries];
 const tr=(z,e)=>T(z,e);
 const read=()=>C.clean(JSON.parse(localStorage.getItem(C.keyFor(KEY))||'null'));
 function write(meta,expected){if(KEY!==expected||locked||window.LedgerAccount?.canSave()===false)throw Error('Account changed or locked');localStorage.setItem(C.keyFor(expected),JSON.stringify(C.clean(meta)))}
 function scopeCheck(){if(scope!==KEY){if(active?.open)active.close();scope=KEY;filter='all';lastSignature='';lastPage='';statClock=glNow();statDay=today();period='month';clearTimeout(queue);queue=null}if(page!=='stats'){lastPage='';if(active?.open)active.close()}}
 function metaSafe(){try{return read()}catch{return null}}
 function timeMarkup(){scopeCheck();const p=period==='fy'?'year':period;const markup=GoldyTime.markup({value:statDay+'T'+(statClock||glNow()),period:p,lang:state.settings.lang,theme:'gold'});return period==='fy'?markup.replace('data-gt-mode="year" aria-pressed="true"','data-gt-mode="year" aria-pressed="false"'):markup}
 function range(){if(period==='fy'){const d=dateObj(statDay),y=d.getMonth()>=6?d.getFullYear():d.getFullYear()-1;return [y+'-07-01',(y+1)+'-06-30']}if(period==='hour')return [statDay,statDay];const [a,b]=GoldyTime.range(GoldyTime.parse(statDay+'T'+(statClock||glNow())),period);return [dateStr(new Date(a)),dateStr(new Date(b-1))]}
 function records(a,b){const m=metaSafe();if(filter!=='all'&&(!m||(!['income','expense','unfiled'].includes(filter)&&!m.folders.some(f=>f.id===filter))))filter='all';const rs=glPeriodRecords(a,b,period==='hour'?'hour':'day',Number((statClock||glNow()).slice(0,2)));const keep=x=>filter==='all'||C.match(x,filter,m);return {j:rs.j.filter(keep),e:rs.e.filter(keep),w:filter==='all'&&period!=='hour'?state.wages.filter(x=>x.payDate&&x.payDate>=a&&x.payDate<=b):[]}}
 function folderBar(){const m=metaSafe();if(!m)return '<section class="card"><h2>'+tr('自动分类','Auto-classification')+'</h2><p>'+tr('分类数据无法读取，已停止修改。','Folder data cannot be read; changes are blocked.')+'</p></section>';
 const choices=[['all',tr('全部','All')],['income',tr('收入','Income')],['expense',tr('支出','Expense')],['unfiled',tr('未分类','Unfiled')],...m.folders.map(f=>[f.id,f.name])];
 const icon='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6a2 2 0 0 1 2-2h5l3 3h6a2 2 0 0 1 2 2v10H3Z"/></svg>';
 return '<section class="card ledger-stat-folders"><div class="lsf-head"><h2>'+tr('自动分类','Auto-classification')+'</h2><button type="button" data-lsf="scan">'+tr('自动归类','Auto-classify')+'</button></div><div class="lsf-rail">'+choices.map(([id,name])=>'<button type="button" data-lsf="select" data-folder="'+esc(id)+'" aria-pressed="'+(filter===id)+'" class="'+(filter===id?'selected':'')+'">'+icon+'<span>'+esc(name)+'</span></button>').join('')+'<button type="button" data-lsf="new">'+icon+'<span>'+tr('新增分类','New folder')+'</span></button></div><p class="lsf-status" role="status"></p></section>'}
 function say(s){const node=document.querySelector('.lsf-status');if(node)node.textContent=s}
 function newFolder(){const expected=KEY;glModal(tr('新增自动分类文件夹','New classification folder'),'<label for="lsf-name">'+tr('分类名称','Folder name')+'</label><input id="lsf-name" maxlength="40" placeholder="'+tr('例如：账单、房租','e.g. Bills, Rent')+'"><label for="lsf-kind">'+tr('收支范围','Record type')+'</label><select id="lsf-kind"><option value="all">'+tr('全部收支','All records')+'</option><option value="income">'+tr('收入','Income')+'</option><option value="expense">'+tr('支出','Expense')+'</option></select><label for="lsf-keywords">'+tr('关键词（逗号分隔，可留空）','Keywords (comma separated, optional)')+'</label><textarea id="lsf-keywords" rows="3" maxlength="600" placeholder="'+tr('例如：电费、水费、网费','e.g. electricity, water, internet')+'"></textarea><p class="lsf-error" role="status"></p>',d=>{const err=d.querySelector('.lsf-error');try{const name=d.querySelector('#lsf-name').value.trim(),kind=d.querySelector('#lsf-kind').value,keywords=[...new Set(d.querySelector('#lsf-keywords').value.split(/[,，、;\n]+/).map(s=>s.trim()).filter(Boolean))],m=read();if(!name||name.length>40||['全部','收入','支出','未分类','新增分类','all','income','expense','unfiled','new folder'].includes(name.toLowerCase())||m.folders.some(f=>f.name.toLowerCase()===name.toLowerCase())||m.folders.length>=100){err.textContent=tr('请输入未使用的分类名称（最多100个自定义分类）。','Use a unique folder name (up to 100 custom folders).');return false}if(keywords.length>40){err.textContent=tr('关键词最多40个。','Up to 40 keywords.');return false}m.folders.push({id:'folder-'+uid(),name,kind,keywords});write(m,expected);lastSignature='';schedule(true);return true}catch(e){err.textContent=tr('保存失败，未修改原有账目。','Save failed; original records are unchanged.');return false}})}
 function schedule(force=false){clearTimeout(queue);queue=setTimeout(()=>{queue=null;if(page==='stats'&&scope===KEY&&!document.querySelector('dialog[open]'))scan(false,force)},180)}
 function afterRender(){if(page!=='stats')return;if(lastPage!=='stats'){lastPage='stats';schedule()}}
 function scan(manual=false,force=false){
  if(page!=='stats'||busy||active?.open||locked)return;
  const ac=window.GoldyAutoClassify;if(!ac){if(manual)say(tr('共享自动归类组件尚未加载，请刷新后重试。','Shared classification component is unavailable. Refresh and retry.'));return}
  const m=metaSafe(),expected=KEY;if(!m)return;if(!m.folders.length){if(manual)say(tr('请先新增自动分类文件夹。','Create a classification folder first.'));return}
  const rs=allRecords();const sig=JSON.stringify([expected,m,rs.map(x=>[x.id,C.rev(x)])]);if(!manual&&!force&&sig===lastSignature)return;lastSignature=sig;
  let proposals=C.candidates(rs,m,ac.suggest);const declineKey=C.keyFor(expected)+':declined';if(!manual)proposals=ac.filterDeclined(declineKey,proposals);if(!proposals.length){if(manual)say(tr('没有可识别的未分类账目。','No matching unfiled entries.'));return}
  const byId=new Map(rs.map(x=>[x.id,x]));const rows=proposals.map(p=>{const x=byId.get(p.id);return {...p,title:(x.note||x.project||tr('无备注','No note'))+' · '+glMoney(x.currency,x.net),reason:x.date+' · '+(C.kindOf(x)==='income'?tr('收入','Income'):tr('支出','Expense'))+' · '+(p.evidence||[]).join('、')}});
  active=ac.review({rows,categories:m.folders,lang:state.settings.lang,apply:chosen=>{if(KEY!==expected||page!=='stats')throw Error('Account or page changed');busy=true;try{const fresh=read(),out=C.apply(allRecords(),fresh,chosen);write(out.meta,expected);return {applied:out.applied}}finally{busy=false}},onDecline:rows=>{if(KEY===expected)ac.remember(declineKey,rows)},onClose:()=>{active=null;if(KEY===expected&&page==='stats')render()}});
  const copy=active.querySelector('.goldy-ac-copy');if(copy)copy.textContent=tr('以下账目已识别出可能的分类，是否自动归类？','Suggested folders for these ledger entries. Apply selected suggestions?');
 }
 document.addEventListener('goldy:timechange',e=>{if(page!=='stats'||!e.target.classList.contains('goldy-time'))return;const v=e.detail;if(v.action==='mode')period=v.period;else{const [d,t]=v.value.split('T');if(!validDate(d))return;statDay=d;statClock=t;if(period==='fy'&&v.action==='shift')period='fy'}render()});
 document.addEventListener('click',e=>{const b=e.target.closest('[data-lsf]');if(!b||page!=='stats')return;const a=b.dataset.lsf;if(a==='new')newFolder();else if(a==='scan')scan(true);else if(a==='select'){const m=metaSafe();if(!m)return;const f=b.dataset.folder;if(['all','income','expense','unfiled'].includes(f)||m.folders.some(x=>x.id===f)){filter=f;render()}}else if(a==='unlink'){const expected=KEY;const m=metaSafe();if(!m)return;try{const id=b.dataset.record,old=m.links.find(x=>x[0]===id),r=allRecords().find(x=>x.id===id);if(!old||!r)return;if(!confirm(tr('移出分类？原账目不会删除。','Remove from folder? The original entry is retained.')))return;m.links=m.links.filter(x=>x[0]!==id);write(m,expected);window.GoldyAutoClassify?.remember(C.keyFor(expected)+':declined',[{id,target:old[1],revision:C.rev(r)}]);render()}catch{say(tr('修改失败。','Change failed.'))}}});
 function detail(j,e){const m=metaSafe(),f=m?.folders.find(x=>x.id===filter);if(!f)return '';return '<section class="card lsf-detail"><h2>'+esc(f.name)+'</h2>'+([...j,...e].sort((a,b)=>b.date.localeCompare(a.date)).map(x=>'<div class="lsf-record"><span>'+esc(x.date+' · '+(x.note||x.project||tr('无备注','No note')))+'</span><b>'+esc((C.kindOf(x)==='expense'?'−':'+')+glMoney(x.currency,x.net))+'</b><button type="button" data-lsf="unlink" data-record="'+esc(x.id)+'" aria-label="'+tr('移出分类','Remove from folder')+'">×</button></div>').join('')||'<p class="muted">'+tr('暂无记录','No records')+'</p>')+'</section>'}
 function scopeLabel(){return filter==='all'?'':'<p class="muted">'+tr('本页仅统计所选分类；独立工资对账不重复计入。','Only the selected folder is included. Separate payroll reconciliation is excluded.')+'</p>'}
 window.LedgerStats={scopeCheck,timeMarkup,range,records,folderBar,afterRender,detail,scopeLabel,showWages:()=>filter==='all'&&period!=='hour'};
})();
