let data=[], notices=[];
const KEY='park-management-data-v1', NKEY='park-management-notices-v1';
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const unique=a=>[...new Set(a.filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ko'));
const parkNames=()=>unique(data.map(x=>x.parkName));
async function load(){try{const s=localStorage.getItem(KEY);data=s?JSON.parse(s):await(await fetch('./data/parks.json')).json()}catch(e){data=[]}try{notices=JSON.parse(localStorage.getItem(NKEY)||'[]')}catch(e){notices=[]}if(!notices.length)notices=[{title:'공원 이용시설 현황 안내',date:new Date().toISOString().slice(0,10),body:'공원별 이용시설 현황을 확인하실 수 있습니다.'},{title:'시설물 이용 시 안전수칙 준수 안내',date:new Date().toISOString().slice(0,10),body:'시설물 이용 전 사용 방법과 주의사항을 확인해 주세요.'}];}
function persist(){localStorage.setItem(KEY,JSON.stringify(data));localStorage.setItem(NKEY,JSON.stringify(notices));}
function switchTab(tab){document.querySelectorAll('.admin-menu').forEach(b=>b.classList.toggle('active',b.dataset.tab===tab));document.querySelectorAll('.admin-section').forEach(s=>s.classList.toggle('active',s.id==='tab-'+tab));}
function render(){
 const parks=parkNames();
 $('admin-stats').innerHTML=[['공원 종류',unique(data.map(x=>x.parkType)).length+'종'],['공원',parks.length+'개'],['시설물 데이터',data.length.toLocaleString()+'건']].map(x=>`<div class="stat-card"><span>${x[0]}</span><strong>${x[1]}</strong></div>`).join('');
 renderFacilities();renderParks();renderNotices();
}
function renderFacilities(){
 const q=($('facility-search').value||'').toLowerCase();
 $('facility-table').innerHTML=data.map((r,i)=>({...r,i})).filter(r=>(r.parkName+' '+r.facilityName+' '+r.category).toLowerCase().includes(q)).slice(0,500).map(r=>`<tr><td>${esc(r.parkName)}<br><small class="muted">${esc(r.parkType)}</small></td><td>${esc(r.category)}</td><td>${esc(r.facilityName)}</td><td>${esc(r.quantity||'미기재')}</td><td>${esc(r.manufacturer||'미기재')}</td><td><button class="btn secondary" data-edit="${r.i}">수정</button> <button class="btn danger" data-delete="${r.i}">삭제</button></td></tr>`).join('')||'<tr><td colspan="6">데이터가 없습니다.</td></tr>';
 $('facility-table').querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>editFacility(Number(b.dataset.edit)));
 $('facility-table').querySelectorAll('[data-delete]').forEach(b=>b.onclick=()=>{const i=Number(b.dataset.delete);if(confirm('이 시설물 데이터를 삭제할까요?')){data.splice(i,1);persist();render()}});
}
function fillTypeSelect(value='어린이공원'){$('f-type').innerHTML=unique([...data.map(x=>x.parkType),'어린이공원','근린공원','체육공원']).map(t=>`<option ${t===value?'selected':''}>${esc(t)}</option>`).join('')}
function editFacility(i=null){
 $('facility-form-wrap').classList.remove('hidden');$('facility-form-title').textContent=i===null?'시설물 등록':'시설물 수정';
 $('facility-form').reset();$('edit-index').value=i===null?'':String(i);
 const r=i===null?{parkType:'어린이공원',parkName:'',address:'',category:'운동시설',facilityName:'',quantity:'',manufacturer:''}:data[i];
 fillTypeSelect(r.parkType);$('f-park').value=r.parkName;$('f-address').value=r.address;$('f-category').value=r.category;$('f-name').value=r.facilityName;$('f-quantity').value=r.quantity;$('f-maker').value=r.manufacturer;
 $('facility-form-wrap').scrollIntoView({behavior:'smooth',block:'center'});
}
function renderParks(){
 const q=($('park-search').value||'').toLowerCase();
 const rows=parkNames().map(name=>{const r=data.find(x=>x.parkName===name);return {name,type:r.parkType,address:r.address,count:data.filter(x=>x.parkName===name).length}}).filter(x=>(x.name+' '+x.address).toLowerCase().includes(q));
 $('park-table').innerHTML=rows.map(p=>`<tr><td>${esc(p.type)}</td><td>${esc(p.name)}</td><td>${esc(p.address)}</td><td>${p.count}건</td><td><button class="btn secondary" data-park-edit="${esc(p.name)}">정보 수정</button></td></tr>`).join('');
 $('park-table').querySelectorAll('[data-park-edit]').forEach(b=>b.onclick=()=>{const old=b.dataset.parkEdit;const sample=data.find(x=>x.parkName===old);const name=prompt('공원명을 입력하세요.',old);if(name===null||!name.trim())return;const address=prompt('공원 주소를 입력하세요.',sample.address);if(address===null)return;data.forEach(x=>{if(x.parkName===old){x.parkName=name.trim();x.address=address.trim()}});persist();render()});
}
function renderNotices(){$('notice-admin-list').innerHTML=notices.map((n,i)=>`<div class="notice-admin"><div><b>${esc(n.title)}</b><div class="muted">${esc(n.date)} · ${esc(n.body||'')}</div></div><button class="btn danger" data-notice-delete="${i}">삭제</button></div>`).join('')||'<div class="empty">공지사항이 없습니다.</div>';$('notice-admin-list').querySelectorAll('[data-notice-delete]').forEach(b=>b.onclick=()=>{notices.splice(Number(b.dataset.noticeDelete),1);persist();renderNotices()})}
function exportJSON(){const blob=new Blob([JSON.stringify({facilities:data,notices},null,2)],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='park-management-backup.json';a.click();URL.revokeObjectURL(a.href)}
async function run(){
 await load();render();
 document.querySelectorAll('.admin-menu').forEach(b=>b.onclick=()=>switchTab(b.dataset.tab));
 $('facility-search').oninput=renderFacilities;$('park-search').oninput=renderParks;
 $('add-facility').onclick=()=>editFacility(null);$('cancel-facility').onclick=()=>$('facility-form-wrap').classList.add('hidden');
 $('facility-form').onsubmit=e=>{e.preventDefault();const record={parkType:$('f-type').value,parkName:$('f-park').value.trim(),address:$('f-address').value.trim(),category:$('f-category').value,facilityName:$('f-name').value.trim(),quantity:$('f-quantity').value.trim(),manufacturer:$('f-maker').value.trim()};const i=$('edit-index').value;if(i==='')data.push(record);else data[Number(i)]=record;persist();$('facility-form-wrap').classList.add('hidden');render();alert('저장했습니다. 사용자 페이지를 새로고침하면 변경사항이 반영됩니다.')};
 $('notice-form').onsubmit=e=>{e.preventDefault();notices.unshift({title:$('notice-title').value.trim(),date:$('notice-date').value,body:$('notice-body').value.trim()});persist();$('notice-form').reset();renderNotices();alert('공지사항을 등록했습니다.')};
 $('export-data').onclick=exportJSON;
 $('import-data').onclick=async()=>{const file=$('import-file').files[0];if(!file){alert('JSON 파일을 선택해 주세요.');return}try{const obj=JSON.parse(await file.text());if(!Array.isArray(obj.facilities)||!Array.isArray(obj.notices))throw Error('형식 오류');if(!confirm('현재 데이터를 가져온 파일의 내용으로 교체할까요?'))return;data=obj.facilities;notices=obj.notices;persist();render();alert('데이터를 가져왔습니다.')}catch(e){alert('올바른 백업 JSON 파일이 아닙니다.')}};
}
run();
