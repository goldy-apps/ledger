const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');
const data=new Map, events={}; const sandbox={console,window:{},document:{addEventListener:(name,fn)=>(events[name]??=[]).push(fn)},localStorage:{getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)},ledgerFolderCore:()=>({}),T:(z,e)=>z,esc:s=>String(s??''),KEY:'test',state:{jobs:[],entries:[],settings:{currency:'AUD',lang:'zh'}},locked:false,addDays:(d,n)=>new Date(Date.parse(d)+n*864e5).toISOString().slice(0,10),validDate:d=>/^\d{4}-\d\d-\d\d$/.test(d),ledgerPad:x=>String(x).padStart(2,'0'),ledgerMinutes:s=>60*Number(s.split(':')[0])+Number(s.split(':')[1]),dateObj:s=>new Date(s+'T12:00:00Z'),endTime:()=> '10:00',cents:x=>Math.round(Number(x)*100),isNum:x=>x!==''&&Number.isFinite(+x)&&+x>=0,uid:()=> 'new-id',alert:s=>{throw Error(s)},update:fn=>{fn(sandbox.state);return true},render:()=>{},homePeriod:'hour',day:'2026-12-20',editing:null,draft:null};sandbox.window.addEventListener=()=>{};
vm.createContext(sandbox);
function run(code){return vm.runInContext(code,sandbox)}
for(const f of ['ledger-next.js','ledger-formula.js','ledger-reconcile.js']) {
 let s=fs.readFileSync(f,'utf8');
 if(f==='ledger-reconcile.js')s=s.replace('window.LedgerReconcile={markup};','window.LedgerReconcile={markup,fieldList,leftRaw,autoTable,detailCell,totalFor,edits,editKey,hasEdit,selectBasis,setContext:()=>{from="2026-12-14";to="2026-12-20"}};');
 run(s)
}
const rc=sandbox.window.LedgerReconcile,F=sandbox.window.GLFormula;rc.setContext();
const js=x=>JSON.parse(JSON.stringify(x));const rows=[{amountType:'revenue',price:200000,net:110000,formula:'×55%',date:'2026-12-14',currency:'AUD',minutes:60},{amountType:'gross',price:100000,net:100000,date:'2026-12-14',currency:'AUD',minutes:60},{amountType:'net',price:90000,net:90000,date:'2026-12-14',currency:'AUD',minutes:60},{amountType:'balance',price:5000,net:5000,date:'2026-12-14',currency:'AUD'},{price:5000,net:3000,date:'2026-12-15',currency:'AUD',minutes:30},{amountType:'revenue',price:10000,net:5500,formula:'×55%',date:'2026-12-14',currency:'USD',minutes:30}];
sandbox.rows=rows;
assert.deepEqual(js(run("glTypedAmounts(rows,'revenue')")),{AUD:200000,USD:10000});assert.deepEqual(js(run("glTypedAmounts(rows,'earned')")),{AUD:110000,USD:5500});assert.deepEqual(js(run("glTypedAmounts(rows,'gross')")),{AUD:100000});assert.deepEqual(js(run("glTypedAmounts(rows,'net')")),{AUD:90000});assert.deepEqual(js(run("glTypedAmounts(rows,'balance')")),{AUD:5000});
assert.deepEqual(js(run("glTypedAmounts([...rows,{amountType:'earned',price:120000,net:120000,date:'2026-12-14',currency:'AUD'}],'earned')")),{AUD:120000,USD:5500});
assert.equal(F.auto('hours',{gross:1000,baseRate:40,basePick:'gross'}),20);assert.equal(F.auto('hours',{net:800,baseRate:40,basePick:'gross'}),null);assert.equal(F.auto('hours',{gross:1000,baseRate:40,basePick:'revenue'}),null);assert.equal(F.auto('hours',{earned:1200,baseRate:40,basePick:'earned'}),24);assert.equal(F.auto('super',{gross:1000,earned:800,basePick:'earned'}),96);assert.equal(F.auto('tax',{gross:1000,allowTax:false}),null);
const doc={currency:'AUD',rows:[{key:'gross',kind:'money',value:100000,label:'账单应收金额',en:'Statement receivable'},{key:'net',kind:'money',value:90000,label:'账单实收金额',en:'Statement received'},{key:'baseRate',kind:'rate',value:3000,label:'基本时薪',en:'Base rate'},{key:'loadingRate',kind:'rate',value:750,label:'临时工加成时薪',en:'Loading rate'},{key:'tax',kind:'money',value:10000,label:'预扣所得税',en:'PAYG'}]};
const m={fields:{},docs:[doc],overrides:{},archives:[]};const fields=rc.fieldList(m,[doc],rows);
for(const [k,v] of [['gross',100000],['net',90000],['earned',110000],['revenue',200000],['balance',5000],['legacy:price',5000],['legacy:net',3000]])assert.equal(rc.totalFor(k,'left',fields,rows,[doc],m).AUD,v,k);
assert.equal(rc.totalFor('gross','left',fields,rows.filter(x=>x.amountType!=='gross'),[doc],m).AUD,undefined);
assert.equal(rc.totalFor('net','right',fields,rows,[doc],m).AUD,90000);
assert.equal(rc.totalFor('hours','left',fields,rows,[doc],m).AUD,1.5);
m.overrides[rc.editKey()]={hours:{basis:{left:'earned'}}};
assert.equal(rc.totalFor('hours','left',fields,rows,[doc],m).AUD,29.33);
m.overrides[rc.editKey()].hours.left={AUD:15};assert.equal(rc.totalFor('hours','left',fields,rows,[doc],m).AUD,15);assert.equal(rc.hasEdit(fields.find(r=>r.key==='hours'),'left',m),true);
delete m.overrides[rc.editKey()].hours.left;assert.equal(rc.hasEdit(fields.find(r=>r.key==='hours'),'left',m),false);assert.equal(rc.totalFor('hours','left',fields,rows,[doc],m).AUD,29.33);
m.overrides[rc.editKey()].gross={left:{AUD:99900},right:{AUD:77000}};assert.equal(rc.totalFor('gross','left',fields,rows,[doc],m).AUD,100000);assert.equal(rc.totalFor('legacy:price','left',fields,rows,[doc],m).AUD,99900);assert.equal(rc.totalFor('gross','right',fields,rows,[doc],m).AUD,77000);assert.equal(m.overrides[rc.editKey()].gross.left.AUD,99900);
run("draft=glInit('09:00');draft.price='100';draft.formula='×55%';draft.amountType='revenue';glSave()");
assert.equal(sandbox.state.jobs[0].amountType,'revenue');assert.equal(sandbox.state.jobs[0].net,5500);assert.equal(sandbox.state.jobs[0].price,10000);
run("glEdit('new-id');draft.amountType='gross';glSave()");assert.equal(sandbox.state.jobs.length,1);assert.equal(sandbox.state.jobs[0].amountType,'gross');assert.equal(sandbox.state.jobs[0].price,10000);
console.log('PASS: typed data, legacy isolation, overlap dedupe, missing source, currency isolation, real save/edit functions, per-role formula basis, manual/restore, original override preservation');
