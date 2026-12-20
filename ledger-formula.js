/* 金耀记账本 · 对账公式栏
   仅负责：编辑对账明细里的「计算方式 / 公式模板 / 自定义公式 / 自动计算数值」
   不读写存储，不改任何账目数据；算出的数值交给调用方填回原数值框。 */
(function(){
  const ATO={
    scale2:[[0,362,0,0],[362,538,0.1500,54.3462],[538,673,0.2500,108.2135],[673,721,0.1700,54.3473],[721,865,0.1790,60.8377],[865,1282,0.3227,185.1935],[1282,2596,0.3200,181.7319],[2596,3653,0.3900,363.4627],[3653,Infinity,0.4700,655.7704]],
    scale1:[[0,188,0.1500,0.1500],[188,371,0.2084,11.0185],[371,515,0.1790,0.1066],[515,932,0.3227,74.1674],[932,2246,0.3200,71.6508],[2246,3303,0.3900,228.8816],[3303,Infinity,0.4700,493.1893]]
  };
  function payg(weekly,scale){
    const w=Number(weekly);
    if(!Number.isFinite(w)||w<=0)return 0;
    const t=ATO[scale]||ATO.scale2;
    const row=t.find(r=>w>=r[0]&&w<r[1])||t[t.length-1];
    const a=row[2],b=row[3];
    if(!a)return 0;
    const x=Math.floor(w)+0.99;
    return Math.max(0,Math.round(a*x-b));
  }
  const r2=n=>Math.round(n*100)/100;
  function money(n){return Number.isFinite(n)?r2(n):null}

  // role: gross|net|hours|baseRate|base|loadingRate|loading|tax|super|other
  const T=(zh,en,lang)=>lang==='en'?en:zh;
  const templates={
    hours:[{id:'hours',name:['应收普通工资 ÷（基本时薪＋加成时薪）','Gross pay ÷ (base rate + loading rate)'],params:[['gross','应收普通工资','Gross pay'],['baseRate','基本时薪','Base rate'],['loadingRate','临时工加成时薪','Loading rate']],
      calc:p=>(p.baseRate+p.loadingRate)>0?r2(p.gross/(p.baseRate+p.loadingRate)):null,unit:'hours'}],
    base:[{id:'base',name:['工作时长 × 基本时薪','Hours × base rate'],params:[['hours','工作时长','Hours'],['baseRate','基本时薪','Base rate']],
      calc:p=>money(p.hours*p.baseRate)}],
    loadingRate:[{id:'loadingRate',name:['澳洲临时工加成（25%）','Australian casual loading (25%)'],params:[['baseRate','基本时薪','Base rate'],['pct','加成比例（%）','Loading (%)']],
      calc:p=>money(p.baseRate*(Number(p.pct)||0)/100)}],
    loading:[{id:'loading',name:['工作时长 × 临时工加成时薪','Hours × loading rate'],params:[['hours','工作时长','Hours'],['loadingRate','临时工加成时薪','Loading rate']],
      calc:p=>money(p.hours*p.loadingRate)}],
    tax:[{id:'tax',name:['ATO 预扣所得税 · 每周 · 申报免税额度','ATO PAYG · weekly · tax-free threshold claimed'],params:[['gross','每周应税工资','Weekly taxable wage'],['scale','税务身份','Tax scale']],
      calc:p=>{const n=payg(p.gross,'scale2');return n}}],
    super:[{id:'super',name:['应收金额 × 养老金 12%','Gross × super 12%'],params:[['gross','应收金额','Gross'],['pct','养老金比例（%）','Super (%)']],
      calc:p=>money(p.gross*(Number(p.pct)||0)/100)}],
    net:[{id:'net',name:['应收金额 − 预扣所得税 − 其他扣款','Gross − PAYG − other deductions'],params:[['gross','应收金额','Gross'],['tax','预扣所得税','PAYG'],['other','其他扣款','Other deductions']],
      calc:p=>money(p.gross-p.tax-(p.other||0))}]
  };
  function roleOf(label,en){
    const zh=label||'',e=(en||'').toLowerCase();
    const z=(...w)=>w.some(k=>zh.includes(k)), w=(...k)=>k.some(x=>e.includes(x));
    if(z('应收')||w('receivable','statement due','gross'))return 'gross';
    if(z('实收')||w('received','statement received'))return 'net';
    if(z('工作时长')||w('hours'))return 'hours';
    if(z('加成时薪')||w('loading rate'))return 'loadingRate';
    if(z('加成工资')||w('casual loading','loading pay'))return 'loading';
    if(z('基本时薪')||w('base rate','base hourly rate'))return 'baseRate';
    if(z('基本工资')||w('base pay','base hourly pay'))return 'base';
    if(z('预扣')||w('payg','withholding'))return 'tax';
    if(z('养老金')||w('super'))return 'super';
    if(z('其他扣款')||w('other deduction'))return 'other';
    return null;
  }
  const VAR=/[A-Za-z_][A-Za-z_0-9]*/g;
  const SAFE=/^[0-9+\-*/().\s]*$/;
  function evalExpr(expr,vars){
    if(!expr||!expr.trim())return null;
    const names=new Set(vars?Object.keys(vars):[]);
    const used=(expr.match(VAR)||[]);
    if(used.some(n=>!names.has(n)))return null;
    const filled=expr.replace(VAR,n=>String(Number(vars[n].value)||0));
    if(!SAFE.test(filled))return null;
    try{const r=Function('"use strict";return ('+filled+')')();return Number.isFinite(r)?r:null}catch(e){return null}
  }
  function mount(box,opt){
    const lang=opt.lang==='en'?'en':'zh';
    const role=opt.role,kinds=opt.kind;
    const list=templates[role]||[];
    const usd=v=>kinds==='hours'?Number(v):Number(v);
    let mode='manual',tpl=list[0]||null;
    const wrap=document.createElement('div');wrap.className='rc-fcalc';
    const modeDefs=[['manual','手动输入','Manual']].concat(list.length?[['tpl','公式模板','Template']]:[],[]).concat([['custom','自定义公式','Custom']]);
    const modeBar='<div class="rc-fmodes" role="group">'+modeDefs.map(([k,zh,en])=>'<button type="button" data-fmode="'+k+'">'+T(zh,en,lang)+'</button>').join('')+'</div>';
    const tplBox='<div class="rc-ftpl" hidden>'+
      '<label>'+T('选择公式模板','Formula template',lang)+'</label>'+
      '<select data-ftpl>'+list.map((t,i)=>'<option value="'+i+'">'+T(t.name[0],t.name[1],lang)+'</option>').join('')+'</select>'+
      '<div class="rc-fcard"><b>'+T('计算公式','Formula',lang)+'</b><span data-fform></span><div class="rc-fparams" data-fparams></div></div>'+
      '<div class="rc-fauto"><span>'+T('自动计算数值','Calculated value',lang)+'</span><b data-fval>—</b></div>'+
      '</div>';
    const cusBox='<div class="rc-fcus" hidden>'+
      '<label>'+T('自定义公式','Custom formula',lang)+'</label>'+
      '<input data-fexpr placeholder="'+T('例如 baseRate*0.25','e.g. baseRate*0.25',lang)+'">'+
      '<p class="muted">'+T('可用变量：hours、gross、net、baseRate、base、loadingRate、loading、tax、super、other（金额按元）','Variables: hours, gross, net, baseRate, base, loadingRate, loading, tax, super, other (amounts in AUD)',lang)+'</p>'+
      '<div class="rc-fauto"><span>'+T('自动计算数值','Calculated value',lang)+'</span><b data-fval2>—</b></div>'+
      '</div>';
    wrap.innerHTML='<label class="rc-flabel">'+T('计算方式','Calculation',lang)+'</label>'+modeBar+(list.length?tplBox:'')+cusBox;
    box.appendChild(wrap);
    const vEl=opt.input, money=opt.kind!=='hours'&&opt.kind!=='date';
    const fmt=v=>{
      if(v===null||v===undefined||v==='')return '—';
      if(opt.kind==='hours')return Number(v).toFixed(1).replace(/\.0$/,'')+T('小时',' h',lang);
      const n=Number(v);
      const SYM={AUD:'A$',CNY:'¥',USD:'US$',EUR:'€',GBP:'£',NZD:'NZ$',HKD:'HK$',JPY:'¥',SGD:'S$',CAD:'C$'};
      const sym=SYM[opt.currency]||(opt.currency?opt.currency+' ':'');
      return sym+n.toLocaleString(lang==='en'?'en-AU':'zh-CN',{minimumFractionDigits:2,maximumFractionDigits:2});
    };
    const setOut=v=>{
      const t=wrap.querySelector('[data-fval]');if(t)t.textContent=fmt(v);
      const t2=wrap.querySelector('[data-fval2]');if(t2)t2.textContent=fmt(v);
      if(v===null||v===''||!Number.isFinite(Number(v)))return;
      vEl.value=money?Number(v).toFixed(2):String(v);
      vEl.dispatchEvent(new Event('input',{bubbles:true}));
    };
    const params=()=>{
      if(!tpl)return {};
      const out={};
      for(const [k,zh] of tpl.params){
        const el=wrap.querySelector('[data-fp="'+k+'"]');
        out[k]=el?(k==='scale'?el.value:Number(el.value)||0):Number(opt.values[k]||0);
      }
      return out;
    };
    const drawParams=()=>{
      if(!tpl)return;
      const host=wrap.querySelector('[data-fparams]');
      host.innerHTML=tpl.params.map(([k,zh,en])=>{
        if(k==='scale')return '<label class="rc-fp"><span>'+T(zh,en,lang)+'</span><select data-fp="'+k+'"><option value="scale2">'+T('申报免税额度','Threshold claimed',lang)+'</option><option value="scale1">'+T('不申报免税额度','No threshold',lang)+'</option></select></label>';
        const v=opt.values[k];
        const val=k==='pct'?(k==='pct'&&v!==undefined?v:(role==='loadingRate'?25:12)):(v===undefined||v===null?'':v);
        return '<label class="rc-fp"><span>'+T(zh,en,lang)+'</span><input type="number" step="0.01" data-fp="'+k+'" value="'+val+'"></label>';
      }).join('');
      wrap.querySelector('[data-fform]').textContent=tpl.name[0];
      host.querySelectorAll('input,select').forEach(el=>{el.oninput=el.onchange=()=>{setOut(tpl.calc(params()))}});
    };
    const pickMode=m=>{
      mode=m;
      wrap.querySelectorAll('[data-fmode]').forEach(b=>b.classList.toggle('selected',b.dataset.fmode===m));
      const tb=wrap.querySelector('.rc-ftpl'),cb=wrap.querySelector('.rc-fcus');
      if(tb)tb.hidden=m!=='tpl';
      if(cb)cb.hidden=m!=='custom';
      vEl.readOnly=false;
      if(m==='tpl'&&tpl){drawParams();setOut(tpl.calc(params()))}
      else if(m==='custom'){const r=evalExpr(wrap.querySelector('[data-fexpr]').value||'',opt.values);setOut(r)}
    };
    wrap.querySelectorAll('[data-fmode]').forEach(b=>b.onclick=()=>pickMode(b.dataset.fmode));
    const sel=wrap.querySelector('[data-ftpl]');
    if(sel)sel.onchange=()=>{tpl=list[Number(sel.value)]||null;drawParams();setOut(tpl?tpl.calc(params()):null)};
    const expr=wrap.querySelector('[data-fexpr]');
    if(expr)expr.oninput=()=>setOut(evalExpr(expr.value,opt.values));
    pickMode('manual');
    return {mode:()=>mode};
  }
  window.GLFormula={mount,roleOf,payg};
})();
