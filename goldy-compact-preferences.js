(()=>{
'use strict';
if(window.GoldyCompactPrefs)return;
const APP='ledger',ledger=APP==='ledger', key='goldy.'+APP+'.theme', en=()=>/^en/i.test(document.documentElement.lang),t=(z,e)=>en()?e:z;
const el=(tag,cls='',txt='')=>{const n=document.createElement(tag);n.className=cls;n.textContent=txt;return n},add=(n,...kids)=>{n.append(...kids);return n},button=(txt,fn,cls='')=>{const b=el('button',cls,txt);b.type='button';b.onclick=fn;return b},note=txt=>el('p','note',txt),panel=(...kids)=>add(el('section','account-panel'),...kids);
const d=ledger?el('dialog','gp-dialog'):document.getElementById('preferences');
if(!d)return;d.classList.add('gp-dialog');if(ledger){d.id='ledger-preferences';document.body.append(d)}
const oldWorld=ledger?null:[...d.children];const view=el('main');if(!ledger)d.replaceChildren();d.append(view);
let mode=null,auth='account',mounted=false,ownerSig='',closing=false;
const user=()=>window.GoldyAccount?.state?.(),sharedReady=()=>window.GoldyAccount?.diagnostics?.().ready===true;
const brand=ledger?['AI 记账本','AI LEDGER']:['AI 世界','WORLD'];
const img=()=>{const n=el('img','gp-hero-logo');n.src=ledger?'goldy-icon-e0558dd204-180.png?v=20261225-0835':'logo-world.jpeg?v=20261220-1139';n.alt='';return n};
const title=(z,e)=>el('h2','',t(z,e));
const row=(label,detail,control)=>add(el('div','account-item'),add(el('div','account-info'),el('h3','',label),el('div','account-sub',detail)),control);
function close(){d.close()}
function clear(){if(mounted){window.GoldyAccount?.clear?.();mounted=false}view.replaceChildren()}
d.addEventListener('close',()=>{if(d.open)return;clear();mode=null;auth='account'});
function selectMode(which,form='account'){
 auth=form;mode=which;draw();if(!d.open)d.showModal();d.scrollTop=0
}
function overview(){view.append(img(),panel(title('我的','Me'),add(el('div','gp-entries'),button(t('账户','Account'),()=>selectMode('me')),button(t('设置','Settings'),()=>selectMode('settings')))))}
function loginForm(){
 const a=window.GoldyAccount;if(!a?.mount){view.append(note(t('账户服务尚未加载，请刷新。','Account service unavailable. Reload.')));return}
 a.clear();mounted=true;const form=a.mount({mode:auth,lang:en()?'en':'zh',tr:t,node:el,link:button,
 field:(label,pass)=>{const i=el('input');i.type=pass?'password':'email';i.placeholder=label;i.setAttribute('aria-label',label);return add(el('label'),i)},
 go:x=>selectMode('me',x==='back'?'account':x),finish:()=>selectMode('me')});
 form.classList.add('account-signin');if(!user()&&auth==='account'){const g=el('div','avatar','G');g.style.margin='4px auto 12px';const h=title('登录 Goldy Account','Sign in to Goldy Account');h.style.textAlign='center';view.append(add(el('div','gp-account-heading'),g,h));}
 view.append(form)
}
function profile(u){const n=u.displayName||u.email?.split('@')[0]||'Goldy';const p=panel(el('div','avatar',n[0].toUpperCase()),add(el('div','account-person'),el('h2','',n),note(u.email||''),el('span','account-verified',t('邮箱已验证','Email verified'))));p.classList.add('account-profile','hero');view.append(p)}
function ledgerSource(){const tmp=document.createElement('template');tmp.innerHTML=window.GoldyLedgerPreferencesSource?.()||'';return tmp.content.querySelector('.me-layout')}
function ledgerAccount(){
 const a=window.LedgerAccount?.authState?.(),u=user(),ok=!!a?.ready&&sharedReady()&&(a.user?.uid||null)===(u?.uid||null);
 if(!ok){view.append(note(t('正在核对记账本账户。本机数据保留。','Checking the ledger account. Local records are retained.')));if(!u)loginForm();return}
 if(u?.emailVerified)profile(u);else loginForm();
 renderLedgerPanels(u)
}
function renderLedgerPanels(u){
 const source=ledgerSource();if(!source)return;
 let wrap=view.querySelector('.gp-ledger-panels');if(!wrap){wrap=el('div','gp-ledger-panels');view.append(wrap)}wrap.replaceChildren();
 // Preserve every original ledger account, restore, comparison and rebuild action in its actual delegated business context.
 const children=[...source.children],themeAt=children.findIndex(x=>x.id==='ledgerThemeSettings');
 for(let i=0;i<children.length;i++){if(i===themeAt||i===themeAt-1)continue;const n=children[i];if(!u&&n.classList.contains('me-account-card'))continue;if(!u&&i===0)continue;
 if(u&&n.classList.contains('me-account-card')){
   n.classList.add('account-panel');const identity=n.querySelector('.me-identity'),status=n.querySelector('#ledgerAccountStatus');
   if(identity&&status){status.classList.add('account-status');identity.replaceWith(row(t('本机保存','Device'),t('当前设备内的记账记录','Ledger records on this device'),el('span','account-status ok',t('本机','Local'))),row(t('Goldy 官方账号','Goldy Account'),t('账号记账数据同步','Account ledger sync'),status));}
 }
 const rebuild=n.querySelector('[data-account=me-rebuild]');if(rebuild){rebuild.disabled=true;rebuild.textContent=t('尚未开放','Unavailable')}
 wrap.append(n)}
}
function worldAccount(){
 const u=user();if(u?.emailVerified){profile(u)}else loginForm();
 view.append(panel(title('数据安全','Data security'),row(t('本机保存','Device'),t('地点、文件夹及打开记录','Places, folders and opened records'),el('span','account-status ok',t('本机','Local'))),row(t('Goldy 官方账号','Goldy Account'),t('地点业务云同步尚未启用','Place records are not cloud-synced'),el('span','account-status',t('未接通','Not connected')))));
 if(u?.emailVerified){const a=window.GoldyAccount; a.clear();mounted=true;const native=a.mount({mode:'account',lang:en()?'en':'zh',tr:t,node:el,link:button,field:(label,pass)=>{const i=el('input');i.type=pass?'password':'email';i.placeholder=label;return add(el('label'),i)},go:x=>selectMode('me',x==='back'?'account':x),finish:()=>selectMode('me')});const actions=el('div','account-actions');native.classList.add('account-logout');actions.append(native);const exp=oldWorld.find(n=>n.id==='export');if(exp){exp.classList.add('primary','account-download');actions.append(exp)}view.append(actions);window.GoldyOnboardingAdapter?.restore?.(en()?'en':'zh')}
}
function themes(){
 const ids=[['classic','经典','Classic','#FFFFFF'],['gold','香槟流金','Champagne Gold','#D9B36A'],['pink','流金珠光粉','Pearl Pink','#E8A4C0'],['green','流金翡翠绿','Emerald Green','#85BF9B'],['blue','冰蓝琉璃','Crystal Blue','#9DBCE5'],['purple','紫晶流光','Amethyst','#B79AD9'],['sapphire','深蓝星光','Sapphire Blue','#7298CD']];
 const o=window.GoldyOnboarding, dots=el('div','gp-theme-row'),caption=note(''),box=panel(title('主题颜色','Theme colour'),dots,caption);
 if(typeof o?.setTheme!=='function'){box.append(note(t('主题服务未加载，请刷新。','Theme service unavailable. Reload.')));return box}
 let current='gold';try{current=localStorage.getItem(key)||current}catch{}
 const mark=()=>{dots.querySelectorAll('button').forEach((n,i)=>{const selected=ids[i][0]===current;n.setAttribute('aria-pressed',String(selected));n.textContent=selected?'✓':''});const p=ids.find(x=>x[0]===current)||ids[1];caption.textContent=t(p[1],p[2])};
 for(const [id,z,e,color] of ids){const b=button('',()=>{o.setTheme(id);try{current=localStorage.getItem(key)||current}catch{}mark()},'dot');b.style.background=color;b.setAttribute('aria-label',t(z,e));dots.append(b)}mark();return box
}
function settings(){
 view.append(themes());
 const lang=panel(title('语言','Language'),add(el('div','gp-entries'),button('简体中文',()=>window.GoldyOnboarding?.setLanguage?.('zh')),button('English',()=>window.GoldyOnboarding?.setLanguage?.('en'))));view.append(lang)
 if(!ledger){
 // Original world controls retain their IDs and original handlers, including additive import and safe export.
 const b=panel(title('数据与隐私','Data & Privacy'));
 for(const n of oldWorld){if(n.id==='export'||n.id==='import'||n.tagName==='LABEL'||n.tagName==='A'||n.dataset.i==='localOnly'){n.classList.remove('account-download');b.append(n)}}
 view.append(b);window.GoldyOnboardingAdapter?.restore?.(en()?'en':'zh')
 }
}
function signature(){const u=user(),a=ledger?window.LedgerAccount?.authState?.():null;return [u?.uid||'',!!u?.emailVerified,sharedReady(),a?.user?.uid||'',!!a?.ready,en()].join('|')}
function draw(){
 if(!mode)return;clear();ownerSig=signature();view.dataset.mode=mode==='me'?'me':mode;
 const heading=mode==='overview'?t('我的','Me'):mode==='settings'?t('我的设置','Settings'):user()?t('我的','Me'):t('登录与账户','Account');
 const x=button('×',()=>{if(!ledger&&mode!=='overview'){selectMode('overview')}else close()},'close');x.setAttribute('aria-label',t(!ledger&&mode!=='overview'?'返回':'关闭',!ledger&&mode!=='overview'?'Back':'Close'));
 view.append(add(el('header'),add(el('div'),el('small','','GOLDY · '+t(...brand)),el('h1','',heading)),x))
 if(mode==='overview')overview();else if(mode==='settings')settings();else if(ledger)ledgerAccount();else worldAccount()
}
function refresh(){
 if(!d.open||!mode)return;
 const sig=signature();if(ledger&&mode==='me'&&(!mounted||sig!==ownerSig)){const y=d.scrollTop;draw();d.scrollTop=y}
 else if(sig!==ownerSig)draw();else if(ledger&&mode==='me'&&mounted&&view.querySelector('.gp-ledger-panels'))renderLedgerPanels(user())
}
window.GoldyCompactPrefs={open:selectMode,refresh};
window.addEventListener('goldy:account-state',refresh);window.addEventListener('goldy:account-settled',refresh);window.addEventListener('goldy:ledger-auth-state',refresh);window.addEventListener('goldy:brand-languagechange',()=>{if(d.open)draw()});
window.addEventListener('click',e=>{
 const b=e.target.closest?.('#goldy-header-account,#goldy-header-settings,[data-gp-open]');if(!b||b.disabled)return;
 e.preventDefault();e.stopImmediatePropagation();const which=b.dataset.gpOpen||(ledger?(b.id==='goldy-header-settings'?'settings':'me'):'overview');selectMode(which)
},true);
window.addEventListener('pagehide',()=>{if(d.open)d.close();clear()});
})();
