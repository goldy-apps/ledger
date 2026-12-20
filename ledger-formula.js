/* 金耀记账本 · 对账公式栏
   仅负责：编辑对账明细里的「计算方式 / 公式模板 / 自定义公式 / 自动计算数值」
   不读写账目数据；算出的数值交给调用方填入原数值框，由原「确认修改」保存。 */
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
    return Math.max(0,Math.round(a*(Math.floor(w)+0.99)-b));
  }
  const r2=n=>Math.round(n*100)/100;
  const money=n=>Number.isFinite(n)?r2(n):null;
  const MEM='goldy-ledger-formula-params-v1';
  const _mem=()=>{try{const m=JSON.parse(localStorage.getItem(MEM)||'{}');return m&&typeof m==='object'?m:{}}catch(e){return{}}};
  const _remember=(k,v)=>{try{if(!Number.isFinite(v)||v<=0)return;const m=_mem();if(m[k]===v)return;m[k]=v;localStorage.setItem(MEM,JSON.stringify(m))}catch(e){}};
  const _rememberRaw=(k,v)=>{try{const m=_mem();if(m[k]===v)return;m[k]=v;localStorage.setItem(MEM,JSON.stringify(m))}catch(e){}};
  const bases=role=>role==='hours'?['revenue','earned','gross','net']:['tax','super'].includes(role)?['gross','earned']:[];
  const baseLabels={revenue:['营业额','Revenue'],earned:['应得','Earned'],gross:['税前','Gross'],net:['税后','Net']};
  const baseChoice=(role,pick)=>bases(role).includes(pick)?pick:'gross';
  const baseButtons=(role,pick,lang)=>bases(role).map(c=>'<button type="button" data-fbase="'+c+'" aria-pressed="'+(c===pick)+'"'+(c===pick?' class="selected"':'')+'>'+T(...baseLabels[c],lang)+'</button>').join('');

  // role: gross|net|hours|baseRate|base|loadingRate|loading|tax|super|other
  const T=(zh,en,lang)=>lang==='en'?en:zh;
  const P={};
  P.hours={id:'hours',name:['所选金额 ÷（基本时薪＋加成时薪）','Selected amount ÷ (base rate + loading rate)'],params:[['net','实收工资','Net pay'],['baseRate','基本时薪','Base rate']],extra:['pct','加成比例（%）','Loading (%)',25],
    calc:p=>{const lr=p.loadingRate>0?p.loadingRate:p.baseRate*p.pct/100;return (p.baseRate+lr)>0?r2(p.net/(p.baseRate+lr)):null}};
  P.base={id:'base',name:['工作时长 × 基本时薪','Hours × base rate'],params:[['hours','工作时长','Hours'],['baseRate','基本时薪','Base rate']],
    calc:p=>money(p.hours*p.baseRate)};
  P.loadingRate={id:'loadingRate',name:['澳洲临时工加成（25%）','Australian casual loading (25%)'],params:[['baseRate','基本时薪','Base rate']],extra:['pct','加成比例（%）','Loading (%)',25],
    calc:p=>money(p.baseRate*p.pct/100)};
  P.loading={id:'loading',name:['工作时长 × 临时工加成时薪','Hours × loading rate'],params:[['hours','工作时长','Hours'],['baseRate','基本时薪','Base rate']],extra:['pct','加成比例（%）','Loading (%)',25],
    calc:p=>money(p.hours*(p.loadingRate>0?p.loadingRate:p.baseRate*p.pct/100))};
  P.tax={id:'tax',name:['ATO 预扣所得税 · 每周 · 申报免税额度','ATO PAYG · weekly · tax-free threshold claimed'],params:[['gross','每周应税工资','Weekly taxable wage'],['scale','税务身份','Tax scale']],
    calc:p=>payg(p.gross,p.scale)};
  P.super={id:'super',name:['所选金额 × 养老金 12%','Selected amount × super 12%'],params:[['gross','税前工资','Gross pay']],extra:['pct','养老金比例（%）','Super (%)',12],
    calc:p=>money(p.gross*p.pct/100)};
  P.net={id:'net',name:['税前工资 − 预扣所得税 − 其他扣款','Gross − PAYG − other deductions'],params:[['gross','税前工资','Gross pay'],['tax','预扣所得税','PAYG'],['other','其他扣款','Other deductions']],
    calc:p=>money(p.gross-p.tax-(p.other||0))};
  const templates={hours:[P.hours],base:[P.base],loadingRate:[P.loadingRate],loading:[P.loading],tax:[P.tax],super:[P.super],net:[P.net]};

  function roleOf(label,en){
    const zh=label||'',e=(en||'').toLowerCase();
    const z=(...w)=>w.some(k=>zh.includes(k)), w=(...k)=>k.some(x=>e.includes(x));
    if(z('营业金额')||w('business revenue'))return 'revenue';
    if(z('营业余额')||w('business balance'))return 'balance';
    if(z('应得工资')||w('earned pay'))return 'earned';
    if(z('税前工资','应收')||w('receivable','statement due','gross'))return 'gross';
    if(z('税后工资','实收')||w('received','statement received','net pay'))return 'net';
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
    const used=(expr.match(VAR)||[]);
    if(used.some(n=>!(n in vars)))return null;
    if(used.some(n=>!Number.isFinite(vars[n])))return null;
    const filled=expr.replace(VAR,n=>String(vars[n]));
    if(!SAFE.test(filled))return null;
    try{const r=Function('"use strict";return ('+filled+')')();return Number.isFinite(r)?r:null}catch(e){return null}
  }
  const SYM={AUD:'A$',CNY:'¥',USD:'US$',EUR:'€',GBP:'£',NZD:'NZ$',HKD:'HK$',JPY:'¥',SGD:'S$',CAD:'C$'};

  function mount(box,opt){
    const lang=opt.lang==='en'?'en':'zh';
    const role=opt.role;
    const list=templates[role]||[];
    const known=opt.values||{};
    const mem=_mem();
    let mode='manual',tpl=list[0]||null,paramsEdited=false;
    const wrap=document.createElement('div');wrap.className='rc-fcalc';
    const modeDefs=[['manual','手动输入','Manual']].concat(list.length?[['tpl','公式模板','Template']]:[]).concat([['custom','自定义公式','Custom']]);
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
      '<p class="muted">'+T('可用变量：revenue、balance、earned、hours、gross、net、baseRate、base、loadingRate、loading、tax、super、other（金额按元）','Variables: revenue, balance, earned, hours, gross, net, baseRate, base, loadingRate, loading, tax, super, other (amounts in AUD)',lang)+'</p>'+
      '<div class="rc-fauto"><span>'+T('自动计算数值','Calculated value',lang)+'</span><b data-fval2>—</b></div>'+
      '</div>';
    wrap.innerHTML='<label class="rc-flabel">'+T('计算方式','Calculation',lang)+'</label>'+modeBar+(list.length?tplBox:'')+cusBox;
    box.appendChild(wrap);
    const vEl=opt.input, isMoney=opt.kind!=='hours'&&opt.kind!=='date';
    const fmt=v=>{
      if(v===null||v===undefined||v===''||!Number.isFinite(Number(v)))return '—';
      if(opt.kind==='hours')return String(Math.round(Number(v)*1000)/1000)+T('小时',' h',lang);
      const sym=SYM[opt.currency]||(opt.currency?opt.currency+' ':'');
      return sym+Number(v).toLocaleString(lang==='en'?'en-AU':'zh-CN',{minimumFractionDigits:2,maximumFractionDigits:2});
    };
    const setOut=v=>{
      const ok=v!==null&&v!==undefined&&v!==''&&Number.isFinite(Number(v));
      wrap.querySelectorAll('[data-fval],[data-fval2]').forEach(t=>t.textContent=fmt(ok?v:null));
      if(!ok){vEl.value='';return;}
      vEl.value=isMoney?Number(v).toFixed(2):String(Math.round(Number(v)*1000)/1000);
      vEl.dispatchEvent(new Event('input',{bubbles:true}));
    };
    // 预填：① 账本/账单里已有的数（两侧都找） ② 上次输入过的数 ③ 由已有数推导 ④ 都没有就留空提示，绝不填 0
    const pctDefault=id=>id==='super'?12:25;
    const seed=(id,k,memo,baseKey,basePick)=>{
      if(baseKey&&k===baseKey&&basePick){const bv=known[basePick];return Number.isFinite(bv)?bv:null}
      if(k==='pct'){const p=known[id+'.pct'];if(Number.isFinite(p))return p;const mv=memo[id+'.pct'];return Number.isFinite(mv)?mv:pctDefault(id)}
      if(k==='scale')return memo[id+'.scale']||'scale2';
      let v=known[k];
      if(Number.isFinite(v))return v;
      if(['revenue','earned','gross','net','tax','hours'].includes(k))return null;
      if(k==='baseRate'&&Number.isFinite(known.loadingRate)&&known.loadingRate>0)return r2(known.loadingRate/((known['pct']??pctDefault(id))/100));
      if(k==='loadingRate'&&Number.isFinite(known.baseRate)&&known.baseRate>0)return r2(known.baseRate*((known['pct']??pctDefault(id))/100));
      if(k==='other')return 0;
      const mv=memo[id+'.'+k];
      if(k==='pct'&&Number.isFinite(mv))return mv;
      return null;
    };
    const params=()=>{
      if(!tpl)return {};
      const out={};
      for(const [k] of tpl.params){
        const el=wrap.querySelector('[data-fp="'+k+'"]');
        if(!el)return null;
        if(k==='scale'){out[k]=el.value}
        else{const n=Number(el.value);if(el.value===''||!Number.isFinite(n))return null;out[k]=n}
      }
      if(tpl.extra){const k=tpl.extra[0];const el=wrap.querySelector('[data-fp="'+k+'"]');const n=el&&el.value!==''?Number(el.value):pctDefault(tpl.id);out[k]=Number.isFinite(n)&&n>0?n:pctDefault(tpl.id)}
      return out;
    };
    let baseKey=null,basePick=baseChoice(role,opt.basePick);
    const calc=()=>{const p=params();return p&&tpl&&!(tpl.id==='tax'&&!opt.allowTax)?tpl.calc(p):null};
    const drawParams=()=>{
      if(!tpl)return;
      const host=wrap.querySelector('[data-fparams]');
      const cols=[...tpl.params].concat(tpl.extra?[tpl.extra]:[]);
      baseKey=bases(role).length?(tpl.params.find(([k])=>k==='gross'||k==='net')||[])[0]:null;
      basePick=baseKey?baseChoice(role,basePick):null;
      const baseName=c=>T(...baseLabels[c],lang);
      host.innerHTML=cols.map(([k,zh,en])=>{
        if(k==='scale')return '<label class="rc-fp"><span>'+T(zh,en,lang)+'</span><select data-fp="'+k+'"><option value="scale2">'+T('申报免税额度','Threshold claimed',lang)+'</option><option value="scale1">'+T('不申报免税额度','No threshold',lang)+'</option></select></label>';
        if(baseKey&&k===baseKey){
          const v=seed(tpl.id,k,mem,baseKey,basePick);
          return '<div class="rc-fp rc-fpbase"><span><b data-fbaselabel>'+baseName(basePick)+'</b><span class="rc-fbasebtns" role="group">'+baseButtons(role,basePick,lang)+'</span></span><input type="number" inputmode="decimal" step="0.01" data-fp="'+k+'" value="'+(v===null?'':v)+'" placeholder="'+T('未记录，请输入','Not recorded, enter',lang)+'"></div>';
        }
        const v=seed(tpl.id,k,mem);
        return '<label class="rc-fp"><span>'+T(zh,en,lang)+'</span><input type="number" inputmode="decimal" step="0.01" data-fp="'+k+'" value="'+(v===null?'':v)+'" placeholder="'+T('未记录，请输入','Not recorded, enter',lang)+'"></label>';
      }).join('');
      wrap.querySelector('[data-fform]').textContent=tpl.name[lang==='en'?1:0]+(baseKey?(lang==='en'?' · ':' · ')+baseName(basePick):'');
      host.querySelectorAll('input,select').forEach(el=>{
        const k=el.dataset.fp;
        const on=()=>{paramsEdited=true;if(k==='scale')_remember(tpl.id+'.'+k,el.value);else _remember(tpl.id+'.'+k,Number(el.value));setOut(calc())};
        el.oninput=on;el.onchange=on;
      });
      host.querySelectorAll('[data-fbase]').forEach(btn=>btn.onclick=()=>{
        basePick=btn.dataset.fbase;
        host.querySelectorAll('[data-fbase]').forEach(x=>{x.classList.toggle('selected',x.dataset.fbase===basePick);x.setAttribute('aria-pressed',String(x.dataset.fbase===basePick))});
        const lb=host.querySelector('[data-fbaselabel]');if(lb)lb.textContent=baseName(basePick);
        const inp=host.querySelector('[data-fp="'+baseKey+'"]');const bv=known[basePick];inp.value=Number.isFinite(bv)?bv:'';
        const ff=wrap.querySelector('[data-fform]');if(ff)ff.textContent=tpl.name[lang==='en'?1:0]+' · '+baseName(basePick);
        setOut(calc());
      });
    };
    const pickMode=m=>{
      mode=m;
      wrap.querySelectorAll('[data-fmode]').forEach(b=>b.classList.toggle('selected',b.dataset.fmode===m));
      const tb=wrap.querySelector('.rc-ftpl'),cb=wrap.querySelector('.rc-fcus');
      if(tb)tb.hidden=m!=='tpl';
      if(cb)cb.hidden=m!=='custom';
      vEl.readOnly=false;
      if(m==='tpl'&&tpl){drawParams();setOut(calc())}
      else if(m==='custom'){const r=evalExpr(wrap.querySelector('[data-fexpr]').value||'',opt.values||{});setOut(r)}
    };
    wrap.querySelectorAll('[data-fmode]').forEach(b=>b.onclick=()=>pickMode(b.dataset.fmode));
    const sel=wrap.querySelector('[data-ftpl]');
    if(sel)sel.onchange=()=>{tpl=list[Number(sel.value)]||null;drawParams();setOut(calc())};
    const expr=wrap.querySelector('[data-fexpr]');
    if(expr)expr.oninput=()=>setOut(evalExpr(expr.value,opt.values||{}));
    pickMode(opt.defaultTemplate&&list.length?'tpl':'manual');
    return {mode:()=>mode,basePick:()=>basePick,paramsEdited:()=>paramsEdited};
  }
  // 自动公式：按栏目角色和已知输入直接算一个数（金额：元；工作时长：小时）；缺关键输入返回 null
  function auto(role,inp){
    const src=inp||{};
    const n=k=>Number.isFinite(src[k])?src[k]:null;
    const gross=n('gross'),net=n('net'),hours=n('hours'),baseRate=n('baseRate'),loadingRate=n('loadingRate'),tax=n('tax'),other=n('other')??0;
    const pick=baseChoice(role,src.basePick);
    const amt=()=>n(pick);
    const pct=Number.isFinite(src.pct)&&src.pct>0?src.pct:25,spct=Number.isFinite(src.superPct)&&src.superPct>0?src.superPct:12;
    const lr=()=>loadingRate>0?loadingRate:(baseRate>0?r2(baseRate*pct/100):0);
    switch(role){
      case 'baseRate':return lr()>0?r2(lr()/(pct/100)):null;
      case 'loadingRate':return baseRate>0?r2(baseRate*pct/100):null;
      case 'hours':{const den=(baseRate||0)+lr(),base=amt();return (base!=null&&base>=0&&baseRate>0&&den>0)?r2(base/den):null}
      case 'base':return (hours!=null&&baseRate>0)?r2(hours*baseRate):null;
      case 'loading':{const l=lr();return (hours!=null&&l>0)?r2(hours*l):null}
      case 'tax':{const b=amt();return src.allowTax&&b!=null?payg(b,src.scale||'scale2'):null}
      case 'super':{const b=amt();return b!=null&&b>=0?r2(b*spct/100):null}
      case 'other':return null;
      case 'net':return (gross!=null&&tax!=null&&n('other')!=null)?r2(gross-tax-other):null;
      case 'gross':return null;
    }
    return null;
  }
  window.GLFormula={mount,roleOf,payg,auto,bases,baseChoice,baseButtons};
})();
