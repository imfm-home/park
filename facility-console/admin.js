const API="https://park-management-api.inimc.workers.dev";
const $=id=>document.getElementById(id);
let token=sessionStorage.getItem("park-admin-token")||"", facilities=[], notices=[];
let wizard={step:1,type:"",park:"",category:"",index:null,mode:"edit"};
async function api(path,options={}) {
 const headers={"Content-Type":"application/json",...(options.headers||{})}; if(token)headers.Authorization=`Bearer ${token}`;
 const response=await fetch(API+path,{...options,headers});
 const result=await response.json().catch(()=>({success:false,message:"서버 응답을 읽을 수 없습니다."}));
 if(!response.ok||!result.success)throw new Error(result.message||`HTTP ${response.status}`); return result;
}
function esc(v){return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function showLogin(){$("login-view").hidden=false;$("admin-view").hidden=true;}
function showAdmin(){$("login-view").hidden=true;$("admin-view").hidden=false;}
async function login(e){e.preventDefault();$("login-error").textContent="";try{const r=await api("/api/login",{method:"POST",body:JSON.stringify({username:$("username").value.trim(),password:$("password").value})});token=r.token;sessionStorage.setItem("park-admin-token",token);showAdmin();await loadAll();}catch(err){$("login-error").textContent=err.message;}}
async function loadAll(){try{const [p,n]=await Promise.all([api("/api/data?name=parks"),api("/api/data?name=notices")]);facilities=Array.isArray(p.data)?p.data:[];notices=Array.isArray(n.data)?n.data:[];$("facility-status").textContent=`공원·시설 데이터 ${facilities.length.toLocaleString()}건을 불러왔습니다.`;renderWizard();renderNotices();}catch(e){alert("데이터를 불러오지 못했습니다: "+e.message);}}
const uniq=a=>[...new Set(a.filter(Boolean))].sort((a,b)=>a.localeCompare(b,"ko"));
const types=()=>uniq(facilities.map(r=>r.parkType));
const parks=type=>uniq(facilities.filter(r=>r.parkType===type).map(r=>r.parkName));
const categories=park=>uniq(facilities.filter(r=>r.parkType===wizard.type&&r.parkName===park).map(r=>r.category));
function setStep(step){wizard.step=step;renderWizard();}
function startWizard(mode="edit"){wizard={step:1,type:"",park:"",category:"",index:null,mode};renderWizard();$("wizard").scrollIntoView({behavior:"smooth",block:"start"});}
function renderWizard(){
 const steps=[...$("step-indicator").children];steps.forEach((el,i)=>el.classList.toggle("active",i+1===wizard.step));
 $("wizard-back").hidden=wizard.step===1;$("wizard-cancel").hidden=wizard.step===1&&wizard.mode==="edit";
 $("wizard-count").textContent=wizard.mode==="add"?"새 시설물 등록":wizard.index!==null?"선택한 항목 수정":"단계별로 선택해 주세요";
 const c=$("wizard-content");let title="",body="";
 if(wizard.step===1){title="공원 종류를 선택하세요";body=choiceGrid(types().map(t=>({value:t,sub:`${parks(t).length}개 공원`,icon:"🌳"})),"type");}
 if(wizard.step===2){title="공원을 선택하세요";body=choiceGrid(parks(wizard.type).map(p=>({value:p,sub:(facilities.find(r=>r.parkType===wizard.type&&r.parkName===p)||{}).address||"주소 미등록"})),"park");}
 if(wizard.step===3){title="시설 분류를 선택하세요";body=choiceGrid(categories(wizard.park).map(x=>({value:x,sub:`${facilities.filter(r=>r.parkType===wizard.type&&r.parkName===wizard.park&&r.category===x).length}개 항목`,icon:"📁"})),"category");}
 if(wizard.step===4){
  title="수정할 시설물을 선택하세요";
  const matches=facilities.map((r,i)=>({...r,_i:i})).filter(r=>r.parkType===wizard.type&&r.parkName===wizard.park&&r.category===wizard.category);
  body=matches.length?`<div class="choice-grid">${matches.map(r=>`<button class="choice" data-index="${r._i}"><strong>${esc(r.facilityName||"이름 미기재")}</strong><small>수량 ${esc(r.quantity??"미기재")} · ${esc(r.manufacturer||"제조사 미기재")}</small></button>`).join("")}</div>`:'<p class="empty">이 분류에 등록된 시설물이 없습니다.</p>';
 }
 if(wizard.step===5){title=wizard.mode==="add"?"새 시설물 정보 입력":"시설물 정보를 수정하세요";body=editForm();}
 $("wizard-title").textContent=title;c.innerHTML=body;
 c.querySelectorAll("[data-type]").forEach(b=>b.onclick=()=>{wizard.type=b.dataset.type;wizard.park="";wizard.category="";setStep(2)});
 c.querySelectorAll("[data-park]").forEach(b=>b.onclick=()=>{wizard.park=b.dataset.park;wizard.category="";setStep(3)});
 c.querySelectorAll("[data-category]").forEach(b=>b.onclick=()=>{wizard.category=b.dataset.category;setStep(4)});
 c.querySelectorAll("[data-index]").forEach(b=>b.onclick=()=>{wizard.index=Number(b.dataset.index);setStep(5)});
 const form=$("facility-form");if(form)form.onsubmit=saveForm;
}
function choiceGrid(items,key){return items.length?`<div class="choice-grid">${items.map(x=>`<button class="choice" data-${key}="${esc(x.value)}"><strong>${esc(x.icon||"")}${esc(x.value)}</strong><small>${esc(x.sub||"")}</small></button>`).join("")}</div>`:'<p class="empty">선택할 항목이 없습니다.</p>';}
function editForm(){
 const r=wizard.index===null?{parkType:wizard.type,parkName:wizard.park,category:wizard.category}:facilities[wizard.index];
 return `<form id="facility-form" class="edit-form">
 <div class="form-grid">
 <label>공원 종류<input id="f-type" required value="${esc(r.parkType)}"></label><label>공원명<input id="f-park" required value="${esc(r.parkName)}"></label>
 <label class="wide">주소<input id="f-address" value="${esc(r.address)}"></label><label>시설 분류<input id="f-category" required value="${esc(r.category)}"></label>
 <label>시설물명<input id="f-name" required value="${esc(r.facilityName)}"></label><label>수량<input id="f-quantity" type="number" min="0" step="1" value="${esc(r.quantity)}"></label>
 <label>제조사<input id="f-maker" value="${esc(r.manufacturer)}"></label><label class="wide">사용방법·안전수칙<textarea id="f-usage" rows="4">${esc(r.usage)}</textarea></label>
 <label class="wide">안내 이미지 URL<input id="f-image" type="url" value="${esc(r.imageUrl)}" placeholder="https://..."></label></div>
 <div class="actions"><button class="primary">입력 반영</button><button type="button" id="form-cancel" class="secondary">취소</button></div></form>`;
}
function saveForm(e){e.preventDefault();const record={parkType:$("f-type").value.trim(),parkName:$("f-park").value.trim(),address:$("f-address").value.trim(),category:$("f-category").value.trim(),facilityName:$("f-name").value.trim(),quantity:$("f-quantity").value,manufacturer:$("f-maker").value.trim(),usage:$("f-usage").value.trim(),imageUrl:$("f-image").value.trim()};
 if(wizard.index===null)facilities.push(record);else facilities[wizard.index]={...facilities[wizard.index],...record};
 $("facility-status").textContent="변경 내용이 화면에 반영되었습니다. GitHub 저장을 눌러 최종 저장하세요.";wizard={step:1,type:"",park:"",category:"",index:null,mode:"edit"};renderWizard();}
async function saveFacilities(){try{await api("/api/data",{method:"PUT",body:JSON.stringify({name:"parks",data:facilities})});$("facility-status").textContent="GitHub 저장 완료. 홈페이지 반영까지 잠시 걸릴 수 있습니다.";alert("시설물 데이터가 GitHub에 저장되었습니다.");}catch(e){alert("저장 실패: "+e.message);}}
function renderNotices(){$("notice-list").innerHTML=notices.map((n,i)=>`<div class="notice-item"><div><b>${esc(n.title)}</b><div class="muted">${esc(n.date)} · ${esc(n.body)}</div></div><button class="small-btn del" data-n-del="${i}">삭제</button></div>`).join("")||'<p class="muted">등록된 공지사항이 없습니다.</p>';$("notice-list").querySelectorAll("[data-n-del]").forEach(b=>b.onclick=()=>{notices.splice(Number(b.dataset.nDel),1);renderNotices();});}
$("notice-form").onsubmit=e=>{e.preventDefault();notices.unshift({title:$("notice-title").value.trim(),date:$("notice-date").value,body:$("notice-body").value.trim()});$("notice-form").reset();renderNotices();};
async function saveNotices(){try{await api("/api/data",{method:"PUT",body:JSON.stringify({name:"notices",data:notices})});$("notice-status").textContent="GitHub 저장 완료";alert("공지사항이 GitHub에 저장되었습니다.");}catch(e){alert("저장 실패: "+e.message);}}
async function loadAudit(){try{const r=await api("/api/audit");$("audit-list").innerHTML=(r.data||[]).map(x=>`<div class="audit-item"><b>${esc(x.action)} · ${esc(x.target)}</b><small>${esc(x.at)} / ${esc(x.username)} / ${esc(x.count)}건</small></div>`).join("")||"<p class='muted'>수정 이력이 없습니다.</p>";}catch(e){$("audit-list").textContent="이력 조회 실패: "+e.message;}}
document.querySelectorAll(".tab").forEach(b=>b.onclick=()=>{document.querySelectorAll(".tab").forEach(x=>x.classList.toggle("active",x===b));["facilities","notices","audit"].forEach(t=>$("panel-"+t).hidden=t!==b.dataset.tab);if(b.dataset.tab==="audit")loadAudit();});
$("login-form").onsubmit=login;$("add").onclick=()=>startWizard("add");$("save-facilities").onclick=saveFacilities;$("save-notices").onclick=saveNotices;$("search").oninput=()=>{const q=$("search").value.trim().toLowerCase();if(!q){startWizard("edit");return;}const hit=facilities.findIndex(r=>[r.parkType,r.parkName,r.category,r.facilityName].join(" ").toLowerCase().includes(q));if(hit>=0){const r=facilities[hit];wizard={step:5,type:r.parkType,park:r.parkName,category:r.category,index:hit,mode:"edit"};renderWizard();}};
$("wizard-back").onclick=()=>setStep(Math.max(1,wizard.step-1));$("wizard-cancel").onclick=()=>startWizard("edit");$("wizard-content").addEventListener("click",e=>{if(e.target.id==="form-cancel")startWizard("edit");});
$("refresh-audit").onclick=loadAudit;$("logout").onclick=async()=>{try{await api("/api/logout",{method:"POST"});}catch{}token="";sessionStorage.removeItem("park-admin-token");showLogin();};
(async()=>{if(token){try{await api("/api/me");showAdmin();await loadAll();}catch{token="";sessionStorage.removeItem("park-admin-token");showLogin();}}else showLogin();})();
