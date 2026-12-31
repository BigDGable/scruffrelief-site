/* Google Ads sales tracking. Loads on public pages only (not /admin/, /ship/, /order/ or /review/).
   Ad personalization is off. Visitors who send Global Privacy Control are not tracked. */
(function(){
  var ID='AW-18667124982', SALE='2pu_CMDX_tgdEPbxlsVF';
  var BUY={'aFacN5cVZdto6Oxe9qdUY00':28.99,'8x25kD9JN60Wa0J4yQdUY01':57.98};
  function save(k,v){try{v===null?sessionStorage.removeItem(k):sessionStorage.setItem(k,v);}catch(e){}}
  function load(k){try{return sessionStorage.getItem(k);}catch(e){return null;}}
  document.addEventListener('click',function(e){
    var a=e.target.closest&&e.target.closest('a[href^="https://buy.stripe.com/"]');
    if(!a)return;
    var v=BUY[a.href.split('/').pop().split('?')[0]];
    if(v)save('sr_checkout',String(v));
  },true);
  if(navigator.globalPrivacyControl)return;
  window.dataLayer=window.dataLayer||[];
  function gtag(){dataLayer.push(arguments);}
  window.gtag=window.gtag||gtag;
  gtag('js',new Date());
  gtag('set','allow_ad_personalization_signals',false);
  gtag('config',ID,{allow_ad_personalization_signals:false});
  var s=document.createElement('script');s.async=true;s.src='https://www.googletagmanager.com/gtag/js?id='+ID;document.head.appendChild(s);
  if(location.pathname.indexOf('/order-confirmed')===0){
    var value=load('sr_checkout');
    if(value){
      var id=new URLSearchParams(location.search).get('session_id')||'';
      gtag('event','conversion',{send_to:ID+'/'+SALE,value:Number(value),currency:'USD',transaction_id:id});
      save('sr_checkout',null);
    }
  }
})();
