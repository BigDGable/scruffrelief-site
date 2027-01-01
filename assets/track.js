/* Ad sales tracking. Visitors who send Global Privacy Control are not tracked.
   Google: public pages only (not /admin/, /ship/, /order/ or /review/), ad personalization off.
   Meta Pixel: homepage, shop page and order confirmation only. Keep it off all other pages. */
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
  var PIXEL='1018033554322719', META=['/','/beard-oil/','/order-confirmed/'].indexOf(location.pathname)>-1;
  if(META){
    !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');
    fbq.disablePushState=true;
    fbq('dataProcessingOptions',['LDU'],0,0);
    fbq('set','autoConfig',false,PIXEL);
    fbq('init',PIXEL);
    fbq('track','PageView');
  }
  if(location.pathname.indexOf('/order-confirmed')===0){
    var value=load('sr_checkout');
    if(value){
      var id=new URLSearchParams(location.search).get('session_id')||'';
      gtag('event','conversion',{send_to:ID+'/'+SALE,value:Number(value),currency:'USD',transaction_id:id});
      if(META)fbq('track','Purchase',{value:Number(value),currency:'USD'});
      save('sr_checkout',null);
    }
  }
})();
