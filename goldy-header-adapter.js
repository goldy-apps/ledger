(()=>{
'use strict';
const themeKey='goldy.ledger.theme';
const tr=(zh,en)=>state.settings.lang==='en'?en:zh;
const choose=v=>{if(state.settings.lang!==v){const button=document.querySelector(`#glLanguage [data-v="${v}"]`);if(!button)return false;button.click();}return state.settings.lang===v;};
const openTheme=()=>{const ui=window.GoldyOnboarding;if(typeof ui?.openTheme!=='function'){alert(tr('通用设置尚未加载，请联网刷新后重试。','Shared settings have not loaded. Refresh online and try again.'));return false;}ui.openTheme();return true;};
function goMe(id){document.querySelector('#nav [data-page="me"]')?.click();const main=document.getElementById('app');if(main&&document.body.hasAttribute('data-ledger-me'))main.scrollTop=0;else document.getElementById(id)?.scrollIntoView({block:'start'});}
window.GoldyOnboardingAdapter={current:()=>state.settings.lang,set:choose,restore:choose,canOpenAccount:()=>!!window.LedgerAccount,openAccount(){goMe('ledgerAccountStatus')},openSettings:openTheme};
document.addEventListener('click',e=>{if(e.target.closest?.('[data-ledger-theme]'))openTheme();});
function syncTheme(value){if(value&&['classic','gold','pink','green','blue','purple','sapphire'].includes(value))window.GoldyOnboarding?.setTheme?.(value);}
window.addEventListener('storage',e=>{if(e.key===themeKey)syncTheme(e.newValue);});
document.addEventListener('visibilitychange',()=>{if(!document.hidden){try{syncTheme(localStorage.getItem(themeKey))}catch{}}});
let observed;
function addLedgerLinks(){
 const panel=document.querySelector('.goldy-coachmark');if(!panel||panel.hidden)return;
 const theme=panel.dataset.mktVisual==='settings'?panel.querySelector('.mkt-theme-section'):null;
 if(theme&&!panel.querySelector('[data-ledger-settings-link]')){
   const button=document.createElement('button');button.type='button';button.className='ledger-shared-settings-link';button.dataset.ledgerSettingsLink='1';button.textContent=tr('记账本专属设置','Ledger settings');
   button.addEventListener('click',()=>{panel.querySelector('.goldy-coach-close')?.click();goMe('ledgerOwnSettings');});theme.insertAdjacentElement('afterend',button);
 }
}
function observeShared(){const p=document.querySelector('.goldy-coachmark');if(!p||p===observed)return;observed=p;new MutationObserver(addLedgerLinks).observe(p,{childList:true,subtree:true,attributes:true,attributeFilter:['data-mkt-visual','hidden']});addLedgerLinks();}
document.addEventListener('goldy:chrome-ready',observeShared);if(window.GoldyOnboarding)observeShared();
})();
