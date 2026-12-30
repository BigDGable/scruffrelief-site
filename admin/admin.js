(function(){
'use strict';
/* Setup values. Neither is secret: the server checks who is signed in on every request. */
var CLIENT_ID='307396170057-3jdog2no11fv4m5pdidua68oagccfvtt.apps.googleusercontent.com';
var ENDPOINT='https://hook.us2.make.com/8xunfnfb1mlnlm2zwvpgr7g438unildg';

if(window.top!==window.self && !window.SR_DEMO){ document.documentElement.textContent=''; return }

var KEY='srAdminSession';
var $=function(i){return document.getElementById(i)};
var S={me:'',orders:[],rec:{},tab:'orders',filter:'ship',q:'',open:null,confirm:null,edit:null,busy:false,loaded:0,draft:{}};
var STOCK=[
  {id:'bottles',name:'Filled bottles',auto:true,hint:'Goes down by itself when a website order ships.'},
  {id:'flat-rate-boxes',name:'Small Flat Rate Boxes',hint:'Free from the USPS online store.'},
  {id:'empty-bottles',name:'Empty bottles and droppers',hint:'1 oz frosted black glass.'},
  {id:'bottle-labels',name:'Bottle labels',hint:'Printed in-house on the NIIMBOT.'}
];
var STATUS={'':'Needs packing',packed:'Packed',hold:'On hold',cancelled:'Cancelled'};
var GROUND={CA:1,NV:1,AZ:1,OR:1,UT:1};

/* ---------- small helpers ---------- */
function esc(t){return String(t==null?'':t).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function plural(n,w){return n+' '+w+(n===1?'':'s')}
function money(n){return '$'+Number(n||0).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g,',')}
function parseDay(s){var m=/^(\d{4})-(\d\d)-(\d\d)/.exec(s||'');return m?new Date(+m[1],m[2]-1,+m[3]):null}
function day(d,y){return d?d.toLocaleDateString('en-US',y?{month:'short',day:'numeric',year:'numeric'}:{weekday:'short',month:'short',day:'numeric'}):''}
function today(){var d=window.SR_NOW?new Date(window.SR_NOW):new Date();return new Date(d.getFullYear(),d.getMonth(),d.getDate())}
function getSession(){try{return localStorage.getItem(KEY)||S.mem||''}catch(e){return S.mem||''}}
function setSession(v){S.mem=v;try{v?localStorage.setItem(KEY,v):localStorage.removeItem(KEY)}catch(e){}}
function toast(t){var e=$('toast');e.textContent=t;e.className='on';clearTimeout(toast.t);toast.t=setTimeout(function(){e.className=''},4500)}
function person(email){var n=String(email||'').split('@')[0];return n?n.charAt(0).toUpperCase()+n.slice(1):''}

/* USPS holidays, so "ship by" dates are real mailing days */
function nth(y,m,wd,n){var d=new Date(y,m,1);d.setDate(1+(wd-d.getDay()+7)%7+(n-1)*7);return d}
function holiday(d){
  var y=d.getFullYear(),k=d.getMonth()+'/'+d.getDate(),mem=new Date(y,5,0);
  while(mem.getDay()!==1) mem.setDate(mem.getDate()-1);
  if(['0/1','5/19','6/4','10/11','11/25'].indexOf(k)>-1) return true;
  var p=new Date(d);p.setDate(p.getDate()-1);
  if(d.getDay()===1&&['0/1','5/19','6/4','10/11','11/25'].indexOf(p.getMonth()+'/'+p.getDate())>-1) return true;
  return [nth(y,0,1,3),nth(y,1,1,3),mem,nth(y,8,1,1),nth(y,9,1,2),nth(y,10,4,4)].some(function(h){return +h===+d});
}
function shipBy(o){
  var d=parseDay(o.orderDate); if(!d) return null; var n=0;
  while(n<2){ d.setDate(d.getDate()+1); if(d.getDay()!==0&&d.getDay()!==6&&!holiday(d)) n++ }
  return d;
}
function place(a){
  var m=/^(.*),\s*([^,]+),\s*([A-Za-z]{2})\s+(\d{5}(?:-\d{4})?)\s*$/.exec(a||'');
  return m?{street:m[1],city:m[2],state:m[3].toUpperCase(),zip:m[4]}:{street:a||'',city:'',state:'',zip:''};
}
function lines(o){var p=place(o.address);return [o.name,p.street,p.city?p.city+', '+p.state+' '+p.zip:''].filter(Boolean)}

/* ---------- server ---------- */
function call(data){
  var ctl=new AbortController(),t=setTimeout(function(){ctl.abort()},45000);
  return fetch(ENDPOINT,{method:'POST',body:new URLSearchParams(data),signal:ctl.signal}).then(function(r){return r.text()}).then(function(x){
    clearTimeout(t); var j; try{j=JSON.parse(x)}catch(e){throw new Error('server')}
    if(j.error==='auth') throw new Error('auth');
    if(!j.ok) throw new Error('server');
    return j;
  },function(e){clearTimeout(t);throw new Error('network')});
}
function api(a,data){var d={a:a,s:getSession()};for(var k in data||{}) d[k]=data[k];return call(d)}
function rows(t,cols){
  return String(t||'').split(';').filter(Boolean).map(function(r){
    var v=r.split('|'),o={};
    cols.forEach(function(c,i){var x=v[i]||'';try{x=decodeURIComponent(x)}catch(e){} o[c]=(x==='null'||x==='undefined')?'':x});
    return o;
  });
}
function load(quiet){
  if(S.busy) return Promise.resolve(); S.busy=true; $('refresh').disabled=true; $('refresh').textContent='Loading';
  return api('list').then(function(j){
    S.me=j.email; S.loaded=Date.now();
    S.orders=rows(j.orders,['orderId','orderDate','name','email','address','qty','total','payment','tracking','shippedAt','reviewCode'])
      .filter(function(o){return o.orderId&&o.orderId.indexOf('SR-TEST')!==0});
    S.orders.forEach(function(o){o.qty=parseInt(o.qty,10)||1;o.total=parseFloat(o.total)||0});
    S.rec={}; rows(j.records,['key','status','note','count','base','low','by','at']).forEach(function(r){S.rec[r.key]=r});
    show('app'); draw(); if(quiet!==true&&quiet) toast(quiet);
  }).catch(fail).then(function(){S.busy=false;$('refresh').disabled=false;$('refresh').textContent='Refresh'});
}
function fail(e){
  if(e.message==='auth'){ setSession(''); signIn('Your sign-in ended. Sign in again.'); return }
  var m=e.message==='network'?'Could not reach the server. Check your connection, then refresh.':'The server had a problem. Refresh, and tell David if it keeps happening.';
  if($('app').hidden){ signIn(m) } else toast(m);
}
function save(key,vals,msg){
  var d={id:key,status:'',note:'',count:'',base:'',low:''}; for(var k in vals) d[k]=String(vals[k]);
  return api('save',d).then(function(){
    d.key=key; d.by=S.me; d.at=new Date().toISOString(); S.rec[key]=d; draw(); toast(msg);
  });
}

/* ---------- sign-in ---------- */
function show(id){$('app').hidden=id!=='app';$('signin').hidden=id!=='signin'}
function signIn(msg){
  show('signin'); $('signmsg').textContent=msg||'';
  if(window.SR_DEMO){ window.SR_DEMO($('gbtn'),onGoogle); return }
  if(signIn.done) return;
  var s=document.createElement('script'); s.src='https://accounts.google.com/gsi/client'; s.async=true;
  s.onload=function(){
    signIn.done=true;
    google.accounts.id.initialize({client_id:CLIENT_ID,callback:onGoogle,hd:'scruffrelief.com',ux_mode:'popup'});
    google.accounts.id.renderButton($('gbtn'),{theme:'filled_black',size:'large',shape:'rectangular',text:'signin_with',width:300});
  };
  s.onerror=function(){$('signmsg').textContent='Google sign-in did not load. Turn off any ad blocker for this page and reload.'};
  document.head.appendChild(s);
}
function onGoogle(r){
  $('signmsg').textContent='Signing you in';
  call({a:'login',t:r.credential}).then(function(j){setSession(j.session);$('signmsg').textContent='';return load()}).catch(function(e){
    $('signmsg').textContent=e.message==='auth'?'That Google account does not have access. Choose your scruffrelief.com account.':'Sign-in did not go through. Try again in a minute.';
  });
}

/* ---------- order facts ---------- */
function status(o){if(o.tracking) return 'shipped';var r=S.rec[o.orderId];return r&&STATUS[r.status]?r.status:''}
function counts(o){return status(o)!=='cancelled'}
function queue(){return S.orders.filter(function(o){var s=status(o);return s!=='shipped'&&s!=='cancelled'}).sort(function(a,b){
  return (status(a)==='hold')-(status(b)==='hold')||(a.orderDate<b.orderDate?-1:a.orderDate>b.orderDate?1:0)})}
function sum(list,k){return list.reduce(function(t,o){return t+o[k]},0)}
function shippedUnits(){return sum(S.orders.filter(function(o){return o.tracking}),'qty')}
function onHand(it){
  var r=S.rec['stock:'+it.id]; if(!r||r.count==='') return null;
  return it.auto?(+r.count)-(shippedUnits()-(+r.base||0)):+r.count;
}
function lateDays(o){var b=shipBy(o);return b?Math.round((today()-b)/864e5):0}
function ground(o){return !!GROUND[place(o.address).state]}

/* ---------- screens ---------- */
function draw(){
  $('me').textContent=person(S.me);
  var q=queue(); $('badge').hidden=!q.length; $('badge').textContent=q.length;
  Array.prototype.forEach.call($('tabs').children,function(b){b.dataset.tab===S.tab?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current')});
  $('view').innerHTML={orders:vOrders,customers:vCustomers,stock:vStock,sales:vSales,links:vLinks}[S.tab]();
}
function match(o){var q=S.q.trim().toLowerCase();return !q||[o.orderId,o.name,o.email,o.address,o.tracking].join(' ').toLowerCase().indexOf(q)>-1}

function vOrders(){
  var q=queue(),act=q.filter(function(o){return status(o)!=='hold'}),late=act.filter(function(o){return lateDays(o)>0}).length,
      due=act.filter(function(o){return lateDays(o)===0}).length,packed=act.filter(function(o){return status(o)==='packed'}).length;
  var h='<h1 class="lead">'+(act.length?plural(act.length,'order')+' to ship':'Nothing to ship')+'</h1><p class="sub">'
    +(act.length?[late?'<span class="late">'+late+' late</span>':'',due?due+' due today':'',packed?packed+' packed and waiting for a label or tracking':'',plural(sum(act,'qty'),'bottle')+' in total'].filter(Boolean).join(', ')+'.':'New website orders show up here as soon as they are paid.')+'</p>';
  var bottles=onHand(STOCK[0]);
  if(bottles!==null&&bottles<sum(act,'qty')) h+='<p class="sub late">Only '+plural(bottles,'filled bottle')+' on hand. That is not enough for these orders.</p>';
  h+='<div class="tools"><div class="seg" role="group" aria-label="Show">'+[['ship','To ship'],['shipped','Shipped'],['all','All']].map(function(f){
    return '<button type="button" data-filter="'+f[0]+'" aria-pressed="'+(S.filter===f[0])+'">'+f[1]+'</button>'}).join('')+'</div>'
    +'<input type="search" id="q" placeholder="Name, order or city" aria-label="Search orders" value="'+esc(S.q)+'"></div><div id="olist">'+orderList()+'</div>';
  return h;
}
function orderList(){
  var newest=function(a,b){return (b.shippedAt||b.orderDate)<(a.shippedAt||a.orderDate)?-1:1};
  var list=S.filter==='ship'?queue():S.orders.filter(function(o){return S.filter==='all'||o.tracking}).slice().sort(newest);
  list=list.filter(match);
  if(!list.length) return '<div class="empty"><h2>'+(S.q?'No match':S.filter==='ship'?'All caught up':'No orders here yet')+'</h2><p>'
    +(S.q?'Check the spelling, or search all orders.':S.filter==='ship'?'Every order has shipped.':'Orders appear here after checkout.')+'</p></div>';
  return list.map(card).join('');
}
function whenText(o){
  var s=status(o);
  if(s==='shipped') return 'Shipped '+esc(day(parseDay(o.shippedAt))||'');
  if(s==='cancelled') return 'Cancelled';
  var n=lateDays(o),b=shipBy(o);
  return n>0?'<span class="late">'+plural(n,'day')+' late</span>, was due '+esc(day(b)):n===0?'<b>Ship today</b>':'Ship by '+esc(day(b));
}
function card(o){
  var s=status(o),p=place(o.address),open=S.open===o.orderId,g=ground(o);
  return '<article class="label'+(s==='shipped'?' done':'')+'"><button type="button" data-open="'+esc(o.orderId)+'" aria-expanded="'+open+'">'
    +'<span class="svc" title="'+(s==='shipped'?'Shipped':g?'Try Ground Advantage first':'Priority Mail')+'">'+(s==='shipped'?'&#10003;':s==='cancelled'?'&ndash;':(g?'G':'P')+'<small>'+(g?'Ground':'Priority')+'</small>')+'</span>'
    +'<span class="dest"><strong>'+esc(o.name||o.orderId)+'</strong><span>'+esc(p.city?p.city+', '+p.state:p.street)+(s==='packed'||s==='hold'?'<span class="tag '+s+'">'+STATUS[s]+'</span>':'')+'</span>'
    +'<span class="when">'+plural(o.qty,'bottle')+'. '+whenText(o)+'</span></span></button>'+(open?detail(o):'')+'</article>';
}
function detail(o){
  var s=status(o),r=S.rec[o.orderId]||{},id=esc(o.orderId),h='<div class="body">';
  if(s==='shipped'){
    h+='<div class="row"><a class="btn" target="_blank" rel="noopener" href="https://tools.usps.com/go/TrackConfirmAction?tLabels='+encodeURIComponent(o.tracking)+'">Track on USPS</a><button type="button" class="btn line" data-slip="'+id+'">Print packing slip</button></div>'
      +'<address>'+lines(o).map(esc).join('<br>')+'</address>';
  } else if(s!=='cancelled'){
    h+='<ol><li><h3>Buy the label</h3><address>'+lines(o).map(esc).join('<br>')+'</address>'
      +'<p class="hint">'+(ground(o)?'Pick USPS Ground Advantage if it is expected within 3 business days. If not, use Priority Mail.':'Pick Priority Mail. Compare the price by weight with the Small Flat Rate Box and use the cheaper one.')
      +' Enter '+(o.qty===1?'4 oz for one bottle':'the packed weight, rounded up')+', put '+id+' in the reference field, and answer No to hazardous materials.</p>'
      +'<div class="row"><button type="button" class="btn line" data-copy="'+id+'">Copy address</button><a class="btn line" target="_blank" rel="noopener" href="https://www.usps.com/ship/online-shipping.htm">Open Click-N-Ship</a></div></li>'
      +'<li><h3>Pack '+plural(o.qty,'bottle')+'</h3><div class="row"><button type="button" class="btn line" data-slip="'+id+'">Print packing slip</button>'
      +(s==='packed'?'':'<button type="button" class="btn line" data-packed="'+id+'">Mark packed</button>')+'</div>'
      +(s==='packed'?'<p class="hint">Packed'+(r.by?' by '+esc(person(r.by)):'')+'.</p>':'')+'</li>'
      +'<li><h3>Add tracking</h3>';
    if(S.confirm===o.orderId) h+='<div class="confirm"><p>Email '+esc(o.name.split(' ')[0]||'the customer')+' that the order shipped, with tracking '+esc(S.draft.tracking)+'? This can\'t be unsent.</p><p class="err" id="err"></p>'
      +'<div class="row"><button type="button" class="btn" data-send="'+id+'">Mark shipped</button><button type="button" class="btn line" data-back>Go back</button></div></div>';
    else h+='<form data-ship="'+id+'" novalidate><label for="trk">USPS tracking number</label><input type="text" id="trk" inputmode="numeric" autocomplete="off" maxlength="44" value="'+esc(S.draft.tracking||'')+'"><p class="err" id="err"></p>'
      +'<div class="row" style="margin-top:12px"><button class="btn" type="submit">Mark shipped</button></div></form>';
    h+='</li></ol>';
  }
  h+='<hr><dl class="facts"><dt>Order</dt><dd>'+id+'</dd><dt>Placed</dt><dd>'+esc(day(parseDay(o.orderDate),1))+'</dd><dt>Paid</dt><dd>'+money(o.total)
    +(/^pi_\w+$/.test(o.payment)?' (<a target="_blank" rel="noopener" href="https://dashboard.stripe.com/payments/'+esc(o.payment)+'">open in Stripe</a>)':'')+'</dd>'
    +'<dt>Email</dt><dd><a href="mailto:'+esc(encodeURIComponent(o.email).replace('%40','@'))+'?subject='+encodeURIComponent('Your Scruff Relief order '+o.orderId)+'">'+esc(o.email)+'</a></dd>'
    +(o.tracking?'<dt>Tracking</dt><dd>'+esc(o.tracking)+'</dd>':'')+(o.reviewCode?'<dt>Review code</dt><dd>'+esc(o.reviewCode)+'</dd>':'')+'</dl>';
  h+='<form data-note="'+id+'">'+(s==='shipped'?'':'<label for="st">Status</label><select id="st">'+Object.keys(STATUS).map(function(k){return '<option value="'+k+'"'+(k===s?' selected':'')+'>'+STATUS[k]+'</option>'}).join('')+'</select><p class="hint" style="margin:6px 0 14px">Cancelling only removes the order from this list. Refund the customer in Stripe.</p>')
    +'<label for="nt">Private note</label><textarea id="nt" maxlength="500">'+esc(r.note||'')+'</textarea><p class="hint">'+(r.at?'Last changed by '+esc(person(r.by))+', '+esc(new Date(r.at).toLocaleString('en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}))+'.':'Customers never see this.')+'</p>'
    +'<div class="row" style="margin-top:10px"><button class="btn line" type="submit">Save changes</button></div></form></div>';
  return h;
}

function vCustomers(){
  var by={}; S.orders.filter(counts).forEach(function(o){var k=o.email.toLowerCase()||o.name,c=by[k]||(by[k]={name:o.name,email:o.email,n:0,qty:0,total:0,last:'',addr:o.address});
    c.n++;c.qty+=o.qty;c.total+=o.total;if(o.orderDate>=c.last){c.last=o.orderDate;c.name=o.name;c.addr=o.address}});
  var l=Object.keys(by).map(function(k){return by[k]}).sort(function(a,b){return a.last<b.last?1:-1});
  var again=l.filter(function(c){return c.n>1}).length;
  return '<h1 class="lead">'+plural(l.length,'customer')+'</h1><p class="sub">'+(again?plural(again,'customer')+' ordered more than once.':'Website customers only. Amazon keeps its own list.')+'</p>'
    +(l.length?'<div class="list">'+l.map(function(c){var p=place(c.addr);
      return '<div class="item"><h3>'+esc(c.name)+'</h3><p>'+plural(c.n,'order')+', '+plural(c.qty,'bottle')+', '+money(c.total)+'</p><p class="hint">'+esc(p.city?p.city+', '+p.state+'. ':'')+'Last order '+esc(day(parseDay(c.last),1))+'</p><p><a href="mailto:'+esc(encodeURIComponent(c.email).replace('%40','@'))+'">'+esc(c.email)+'</a></p></div>'}).join('')+'</div>':'');
}
function vStock(){
  var low=STOCK.filter(function(it){var n=onHand(it),r=S.rec['stock:'+it.id];return n!==null&&r.low!==''&&n<=+r.low}).length, open=sum(queue(),'qty');
  return '<h1 class="lead">Stock</h1><p class="sub">'+(low?'<span class="late">'+plural(low,'item')+' running low.</span> ':'')+(open?plural(open,'bottle')+' needed for open orders.':'No bottles are waiting to go out.')+'</p><div class="list">'
    +STOCK.map(function(it){var k='stock:'+it.id,r=S.rec[k]||{},n=onHand(it),isLow=n!==null&&r.low!==''&&n<=+r.low;
      return '<div class="item"><div class="count"><h3>'+it.name+'</h3><b class="'+(isLow?'late':'')+'">'+(n===null?'?':n)+'</b></div><p class="hint">'+(isLow?'<span class="late">Low. </span>':'')+it.hint+(r.at?' Counted by '+esc(person(r.by))+', '+esc(day(new Date(r.at)))+'.':' Not counted yet.')+'</p>'
        +(S.edit===it.id?'<form class="edit" data-count="'+it.id+'"><div><label for="c">How many now</label><input type="number" id="c" min="0" max="99999" inputmode="numeric" value="'+(n===null?'':n)+'"></div><div><label for="w">Warn at</label><input type="number" id="w" min="0" max="99999" inputmode="numeric" value="'+esc(r.low||'')+'"></div><p class="err" id="err"></p><div class="row"><button class="btn" type="submit">Save count</button><button type="button" class="btn line" data-edit="">Cancel</button></div></form>'
          :'<div><button type="button" class="quiet" data-edit="'+it.id+'">Update count</button></div>')+'</div>'}).join('')+'</div>';
}
function vSales(){
  var m={},l=S.orders.filter(counts); l.forEach(function(o){var k=o.orderDate.slice(0,7),x=m[k]||(m[k]={n:0,q:0,t:0});x.n++;x.q+=o.qty;x.t+=o.total});
  var ks=Object.keys(m).sort().reverse();
  return '<h1 class="lead">'+money(sum(l,'total'))+' from '+plural(l.length,'order')+'</h1><p class="sub">Website sales only. This is what customers paid, including shipping and tax, before Stripe fees. Cancelled orders are left out.</p>'
    +'<div class="scroll"><table><thead><tr><th scope="col">Month</th><th scope="col">Orders</th><th scope="col">Bottles</th><th scope="col">Paid</th></tr></thead><tbody>'
    +ks.map(function(k){var d=parseDay(k+'-01');return '<tr><td>'+esc(d?d.toLocaleDateString('en-US',{month:'long',year:'numeric'}):k)+'</td><td>'+m[k].n+'</td><td>'+m[k].q+'</td><td>'+money(m[k].t)+'</td></tr>'}).join('')
    +'</tbody></table></div><div class="row" style="margin-top:20px"><button type="button" class="btn line" data-csv>Download orders (CSV)</button></div>';
}
function vLinks(){
  var L=[['USPS Click-N-Ship','https://www.usps.com/ship/online-shipping.htm','Buy and print shipping labels.'],
    ['Free USPS boxes','https://store.usps.com/store/','Reorder Small Flat Rate Boxes when they run low.'],
    ['Customer email','https://mail.google.com/a/scruffrelief.com','Mail to support@ and order@ lands in the Forums tab.'],
    ['Amazon Seller Central','https://sellercentral.amazon.com/orders-v3','Amazon orders are handled there and do not appear in this list.'],
    ['Stripe','https://dashboard.stripe.com/payments','Website payments and refunds.'],
    ['Klaviyo','https://www.klaviyo.com/dashboard','The automatic customer emails.'],
    ['Customer tracking page','https://scruffrelief.com/order/','Where customers look up their own order.'],
    ['Shipping and returns policy','https://scruffrelief.com/shipping-returns/','What the website promises customers.']];
  return '<h1 class="lead">Links</h1><p class="sub">Each site has its own login.</p><div class="list">'+L.map(function(x){return '<div class="item"><h3><a target="_blank" rel="noopener" href="'+x[1]+'">'+x[0]+'</a></h3><p class="hint">'+x[2]+'</p></div>'}).join('')+'</div>';
}

/* ---------- actions ---------- */
function find(id){return S.orders.filter(function(o){return o.orderId===id})[0]}
function err(t){var e=$('err');if(e) e.textContent=t}
function guard(btn,p){btn.disabled=true;return p.catch(function(e){btn.disabled=false;if(e.message==='auth') fail(e);else err(''),toast('Not saved. Check your connection and try again.')})}
function slip(o){
  $('slip').innerHTML='<div class="top"><div><h1>SCRUFF RELIEF</h1><p>2632 Wilshire Blvd #181, Santa Monica, CA 90403</p></div><div><p><b>'+esc(o.orderId)+'</b></p><p>'+esc(day(parseDay(o.orderDate),1))+'</p></div></div>'
    +'<div class="cols"><div><h2>Ship to</h2>'+lines(o).map(esc).join('<br>')+'</div></div>'
    +'<table><thead><tr><th>Item</th><th>Quantity</th></tr></thead><tbody><tr><td>Scruff Relief Beard Oil, 1 fl oz</td><td>'+o.qty+'</td></tr></tbody></table>'
    +'<p>Thank you for your order.</p><p>Not right for you? Returns are hassle free with a money-back guarantee. Email support@scruffrelief.com or call 650-335-8865.</p>';
  window.print();
}
function csv(){
  var c=['orderId','orderDate','name','email','address','qty','total','tracking','shippedAt'];
  var q=function(v){v=String(v);if(/^[=+\-@\t]/.test(v)) v="'"+v;return '"'+v.replace(/"/g,'""')+'"'};
  var t=[c.concat('status').join(',')].concat(S.orders.map(function(o){return c.map(function(k){return q(o[k])}).concat(q(status(o)||'open')).join(',')})).join('\r\n');
  var a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+t],{type:'text/csv'}));a.download='scruff-relief-orders.csv';document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(a.href)},2000);
}
function copy(t){
  var ok=function(){toast('Address copied')};
  if(navigator.clipboard&&navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(ok,function(){toast('Copy did not work. Press and hold the address instead.')});
  else toast('Press and hold the address to copy it.');
}

$('tabs').addEventListener('click',function(e){var b=e.target.closest('[data-tab]');if(!b) return;S.tab=b.dataset.tab;S.open=S.confirm=S.edit=null;S.draft={};S.q='';draw();scrollTo(0,0);$('view').focus({preventScroll:true})});
$('refresh').onclick=function(){load('Up to date')};
$('signout').onclick=function(){var s=getSession();if(s) call({a:'logout',s:s}).catch(function(){});setSession('');S.orders=[];S.rec={};$('view').innerHTML='';if(window.google&&google.accounts) google.accounts.id.disableAutoSelect();signIn('Signed out.')};
$('view').addEventListener('input',function(e){if(e.target.id==='q'){S.q=e.target.value;$('olist').innerHTML=orderList()}else if(e.target.id==='trk') S.draft.tracking=e.target.value});
$('view').addEventListener('click',function(e){
  var b=e.target.closest('button'); if(!b) return; var d=b.dataset,o;
  if('filter' in d){S.filter=d.filter;S.open=S.confirm=null;S.draft={};draw()}
  else if('open' in d){S.open=S.open===d.open?null:d.open;S.confirm=null;S.draft={};$('olist').innerHTML=orderList();var x=$('view').querySelector('[data-open="'+d.open+'"]');if(x){x.focus({preventScroll:true});if(S.open) x.parentNode.scrollIntoView({block:'nearest'})}}
  else if('copy' in d) copy(lines(find(d.copy)).join('\n'));
  else if('slip' in d) slip(find(d.slip));
  else if('packed' in d){var r=S.rec[d.packed]||{};guard(b,save(d.packed,{status:'packed',note:r.note||''},'Marked packed'))}
  else if('back' in d){S.confirm=null;draw()}
  else if('send' in d) send(b,find(d.send));
  else if('edit' in d){S.edit=d.edit||null;draw();if($('c')) $('c').focus()}
  else if('csv' in d) csv();
});
$('view').addEventListener('submit',function(e){
  e.preventDefault(); var f=e.target,d=f.dataset,b=f.querySelector('[type=submit]');
  if('ship' in d){
    var t=$('trk').value.replace(/[\s-]/g,'').toUpperCase();
    if(!/^(\d{20,34}|[A-Z]{2}\d{9}US)$/.test(t)){err('That does not look like a USPS tracking number. It is usually 22 digits.');return}
    if(S.orders.some(function(o){return o.tracking===t})){err('Another order already uses this tracking number.');return}
    S.draft.tracking=t;S.confirm=d.ship;draw();
  } else if('note' in d){
    var st=$('st')?$('st').value:(S.rec[d.note]||{}).status||'';
    guard(b,save(d.note,{status:st,note:$('nt').value.trim()},'Changes saved'));
  } else if('count' in d){
    var c=$('c').value.trim(),w=$('w').value.trim();
    if(!/^\d{1,5}$/.test(c)||(w&&!/^\d{1,5}$/.test(w))){err('Enter whole numbers.');return}
    guard(b,save('stock:'+d.count,{count:c,low:w,base:shippedUnits()},'Count saved').then(function(){S.edit=null;draw()}));
  }
});
function send(b,o){
  b.disabled=true; b.textContent='Sending';
  api('ship',{id:o.orderId,tracking:S.draft.tracking}).then(function(j){
    var m='';try{m=decodeURIComponent(j.msg||'')}catch(e){}
    if(m.indexOf('OK')!==0){b.disabled=false;b.textContent='Mark shipped';err('Nothing was sent. The order could not be updated. Refresh and try again.');return}
    S.open=S.confirm=null;S.draft={};return load('Marked shipped. '+(o.name.split(' ')[0]||'The customer')+' has been emailed.');
  }).catch(function(e){
    if(e.message==='auth') return fail(e);
    err('No clear answer from the server. Refresh before trying again, so the customer does not get two emails.');b.textContent='Refresh first';
  });
}
document.addEventListener('visibilitychange',function(){if(!document.hidden&&!$('app').hidden&&S.loaded&&Date.now()-S.loaded>18e4&&!S.open&&!S.edit) load(true)});

if(getSession()) load(); else signIn();
})();
