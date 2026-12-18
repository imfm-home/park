const DATA_KEY='park-management-data-v1';
const NOTICE_KEY='park-management-notices-v1';
let rows=[], notices=[], selectedType='', selectedPark='', selectedCategory='', mapSelected='';
let kakaoMap=null, geocoder=null, markers=[], infoWindow=null, mapReady=false;
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uniq=a=>[...new Set(a.filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ko'));
const types=()=>uniq(rows.map(r=>r.parkType));
const parks=(type='')=>uniq(rows.filter(r=>!type||r.parkType===type).map(r=>r.parkName));
const parkRows=name=>rows.filter(r=>r.parkName===name);
const categories=name=>uniq(parkRows(name).map(r=>r.category));
const countByPark=name=>parkRows(name).length;
const iconFor=t=>({'어린이공원':'🛝','근린공원':'🌳','체육공원':'🏃'}[t]||'🌿');
const quantityText=v=>{if(v===null||v===undefined||String(v).trim()==='')return '수량 미기재';const n=Number(v);return Number.isFinite(n)?`${Math.round(n)}개`:'수량 미기재'};
async function initData(){
 try{const saved=localStorage.getItem(DATA_KEY);if(saved)rows=JSON.parse(saved);else{const res=await fetch('./data/parks.json');rows=await res.json();}}
 catch(e){rows=[];}
 try{notices=JSON.parse(localStorage.getItem(NOTICE_KEY)||'[]')}catch(e){notices=[]}
 if(!notices.length)notices=[{title:'공원 이용시설 현황 안내',date:new Date().toISOString().slice(0,10),body:'공원별 이용시설 현황을 확인하실 수 있습니다.'},{title:'시설물 이용 시 안전수칙 준수 안내',date:new Date().toISOString().slice(0,10),body:'시설물 이용 전 사용 방법과 주의사항을 확인해 주세요.'}];
}
function nav(page){document.querySelectorAll('.page').forEach(x=>x.classList.remove('active'));$('page-'+page)?.classList.add('active');document.querySelectorAll('.nav-link').forEach(x=>x.classList.toggle('active',x.dataset.page===page));if(page==='map')renderMap();if(page==='steps')renderSteps();window.scrollTo({top:0,behavior:'smooth'});}
function initNav(){document.querySelectorAll('[data-page]').forEach(a=>a.addEventListener('click',e=>{e.preventDefault();nav(a.dataset.page);history.replaceState(null,'','#'+a.dataset.page)}));const p=location.hash.slice(1);if(['home','map','steps'].includes(p))nav(p);}
function renderHome(){
 const parkNames=parks(), typeNames=types(), facilityCount=rows.length;
 $('stats').innerHTML=[['공원 종류',typeNames.length+'종','등록된 공원 분류'],['공원 현황',parkNames.length+'개','전체 공원 수'],['시설물 현황',facilityCount.toLocaleString()+'건','등록된 시설물 데이터']].map(x=>`<div class="stat-card"><span>${x[0]}</span><strong>${x[1]}</strong><small>${x[2]}</small></div>`).join('');
 $('type-cards').innerHTML=typeNames.map(t=>`<button class="type-card" data-type="${esc(t)}"><span class="type-icon">${iconFor(t)}</span><span><strong>${esc(t)}</strong><small>${parks(t).length}개 공원</small></span></button>`).join('');
 $('type-cards').querySelectorAll('[data-type]').forEach(b=>b.onclick=()=>{selectedType=b.dataset.type;nav('steps');renderSteps()});
 $('notice-list').innerHTML=notices.slice().sort((a,b)=>(b.date||'').localeCompare(a.date||'')).map(n=>`<div class="notice-row"><span class="tag">공지</span><b>${esc(n.title)}</b><time>${esc(n.date||'')}</time></div>`).join('')||'<div class="empty">등록된 공지사항이 없습니다.</div>';
}
function uniqueParkRecords(){return parks().map(name=>{const r=parkRows(name)[0];return {name,type:r.parkType,address:r.address||''}})}
function initKakaoMap(){
 const key=window.PARK_CONFIG?.KAKAO_MAP_KEY;
 if(!key||key==='YOUR_KAKAO_JAVASCRIPT_KEY'){ $('map-status').textContent='Kakao JavaScript 키를 config.js에 입력해 주세요.';return; }
 const script=document.createElement('script');script.src=`https://dapi.kakao.com/v2/maps/sdk.js?appkey=${encodeURIComponent(key)}&libraries=services&autoload=false`;
 script.onload=()=>window.kakao.maps.load(()=>{const el=$('park-map');kakaoMap=new kakao.maps.Map(el,{center:new kakao.maps.LatLng(37.4563,126.7052),level:7});geocoder=new kakao.maps.services.Geocoder();infoWindow=new kakao.maps.InfoWindow({zIndex:3});mapReady=true;renderMap();});
 script.onerror=()=>{$('map-status').textContent='지도 SDK를 불러오지 못했습니다. API 키와 등록 도메인을 확인해 주세요.'};document.head.appendChild(script);
}
function renderMap(){
 const q=($('map-search')?.value||'').trim().toLowerCase();
 const list=uniqueParkRecords().filter(p=>!q||(p.name+' '+p.address).toLowerCase().includes(q));
 $('map-park-list').innerHTML=list.map(p=>`<button class="map-park ${mapSelected===p.name?'active':''}" data-park="${esc(p.name)}"><b>${esc(p.name)}</b><small>${esc(p.type)} · ${esc(p.address)}</small></button>`).join('')||'<div class="empty">검색 결과가 없습니다.</div>';
 $('map-park-list').querySelectorAll('[data-park]').forEach(b=>b.onclick=()=>{mapSelected=b.dataset.park;renderMap();focusPark(mapSelected)});
 if(mapReady)plotMarkers(list);
 if(mapSelected){const r=parkRows(mapSelected)[0];$('map-detail').innerHTML=`<b>${esc(mapSelected)}</b><span class="tag">${esc(r.parkType)}</span><p>${esc(r.address)}</p><small class="muted">시설물 데이터 ${countByPark(mapSelected)}건</small>`;}
}
function geocodeAddress(address, callback){
 const attempts=[address, (address.includes('인천')?'':'인천광역시 ')+address].filter(Boolean);let idx=0;
 const next=()=>{if(idx>=attempts.length){callback(null);return;}geocoder.addressSearch(attempts[idx++],(result,status)=>{if(status===kakao.maps.services.Status.OK&&result.length)callback(new kakao.maps.LatLng(result[0].y,result[0].x));else next();});};next();
}
function plotMarkers(list){
 markers.forEach(m=>m.setMap(null));markers=[];let done=0,found=0;const total=list.length;$('map-status').textContent=`주소 위치 변환 중… 0/${total}`;
 list.forEach(p=>geocodeAddress(p.address,position=>{done++;if(position){found++;const marker=new kakao.maps.Marker({map:kakaoMap,position,title:p.name});markers.push(marker);kakao.maps.event.addListener(marker,'click',()=>{mapSelected=p.name;renderMap();focusPark(p.name);infoWindow.setContent(`<div class="map-infowindow"><b>${esc(p.name)}</b><br>${esc(p.address)}</div>`);infoWindow.open(kakaoMap,marker);});}if(done===total){$('map-status').textContent=`지도 표시 ${found}/${total}개 공원 · 주소 확인이 필요한 공원 ${total-found}개`;if(markers.length){const bounds=new kakao.maps.LatLngBounds();markers.forEach(m=>bounds.extend(m.getPosition()));kakaoMap.setBounds(bounds);}}}));
}
function focusPark(name){const r=parkRows(name)[0];if(!mapReady)return;geocodeAddress(r.address,pos=>{if(pos){kakaoMap.setCenter(pos);kakaoMap.setLevel(3);const marker=markers.find(m=>m.getTitle()===name);if(marker){infoWindow.setContent(`<div class="map-infowindow"><b>${esc(name)}</b><br>${esc(r.address)}</div>`);infoWindow.open(kakaoMap,marker);}}});}
function renderSteps(){
 const ts=types();if(!selectedType||!ts.includes(selectedType))selectedType=ts[0]||'';
 const ps=parks(selectedType);if(!ps.includes(selectedPark))selectedPark=ps[0]||'';
 const cs=categories(selectedPark);if(!cs.includes(selectedCategory))selectedCategory=cs[0]||'';
 const sourceItems=parkRows(selectedPark).filter(r=>r.category===selectedCategory);
 const grouped=new Map();sourceItems.forEach(r=>{const key=r.facilityName||'이름 미기재';if(!grouped.has(key))grouped.set(key,[]);grouped.get(key).push(r)});
 const items=[...grouped.entries()].map(([name,group])=>{const nums=group.map(x=>x.quantity).filter(v=>v!==null&&v!==undefined&&String(v).trim()!=='').map(Number);const complete=nums.length===group.length&&nums.every(Number.isFinite);return {...group[0],facilityName:name,quantity:complete?String(nums.reduce((a,b)=>a+b,0)):'',_rows:group.length};});
 $('step-types').innerHTML=ts.map(t=>`<button class="choice ${selectedType===t?'active':''}" data-type="${esc(t)}">${iconFor(t)} ${esc(t)}<small>${parks(t).length}개 공원</small></button>`).join('');
 $('step-types').querySelectorAll('[data-type]').forEach(b=>b.onclick=()=>{selectedType=b.dataset.type;selectedPark='';selectedCategory='';renderSteps()});
 const q=($('step-park-search')?.value||'').trim().toLowerCase();
 $('step-parks').innerHTML=ps.filter(p=>!q||p.toLowerCase().includes(q)).map(p=>{const r=parkRows(p)[0];return `<button class="choice ${selectedPark===p?'active':''}" data-park="${esc(p)}">${esc(p)}<small>${esc(r.address)}</small></button>`}).join('')||'<div class="empty">공원이 없습니다.</div>';
 $('step-parks').querySelectorAll('[data-park]').forEach(b=>b.onclick=()=>{selectedPark=b.dataset.park;selectedCategory='';renderSteps()});
 $('step-categories').innerHTML=cs.map(c=>{const n=parkRows(selectedPark).filter(r=>r.category===c).length;return `<button class="choice ${selectedCategory===c?'active':''}" data-cat="${esc(c)}">${c==='운동시설'?'🏋️':c==='휴양시설'?'🌿':'🪑'} ${esc(c)}<small>${n}건</small></button>`}).join('')||'<div class="empty">시설 분류가 없습니다.</div>';
 $('step-categories').querySelectorAll('[data-cat]').forEach(b=>b.onclick=()=>{selectedCategory=b.dataset.cat;renderSteps()});
 $('step-items').innerHTML=items.length?items.map((it,i)=>`<button class="facility-row" data-item="${i}"><b>${esc(it.facilityName)}</b><small>${quantityText(it.quantity)}</small></button>`).join(''):'<div class="empty">선택한 공원에 시설물 데이터가 없습니다.</div>';
 $('step-items').querySelectorAll('[data-item]').forEach(b=>b.onclick=()=>openFacility(items[Number(b.dataset.item)]));
}
function openFacility(item){
 $('modal-title').textContent=item.facilityName||'시설물 정보';
 const image=item.imageUrl?`<img class="facility-guide-image" src="${esc(item.imageUrl)}" alt="${esc(item.facilityName)} 사용 안내 이미지">`:`<div class="image-placeholder">시설물 사용 안내 이미지가 등록되면 이곳에 표시됩니다.</div>`;
 $('modal-content').innerHTML=`${image}<div class="facility-guide-text">${item.usage?esc(item.usage).replace(/\n/g,'<br>'):'사용방법 및 안전수칙 정보가 준비 중입니다.'}</div><div class="modal-meta">${esc(item.category||'')} · ${quantityText(item.quantity)}</div>`;
 $('facility-modal').classList.remove('hidden');document.body.classList.add('modal-open');
}
function closeFacility(){$('facility-modal').classList.add('hidden');document.body.classList.remove('modal-open')}
async function start(){await initData();initNav();renderHome();$('map-search')?.addEventListener('input',renderMap);$('step-park-search')?.addEventListener('input',renderSteps);$('modal-close').onclick=closeFacility;$('facility-modal').addEventListener('click',e=>{if(e.target===$('facility-modal'))closeFacility()});document.addEventListener('keydown',e=>{if(e.key==='Escape')closeFacility()});initKakaoMap();}
start();
