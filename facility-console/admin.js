
const API = "https://park-management-api.inimc.workers.dev";
const $ = id => document.getElementById(id);
let token = sessionStorage.getItem("park-admin-token") || "";
let facilities = [], notices = [];

async function api(path, options={}) {
  const headers = { "Content-Type":"application/json", ...(options.headers||{}) };
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await fetch(API + path, {...options, headers});
  const result = await response.json().catch(()=>({success:false,message:"서버 응답을 읽을 수 없습니다."}));
  if (!response.ok || !result.success) throw new Error(result.message || `HTTP ${response.status}`);
  return result;
}
function showLogin(){ $("login-view").hidden=false; $("admin-view").hidden=true; }
function showAdmin(){ $("login-view").hidden=true; $("admin-view").hidden=false; }
function esc(v){return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
async function login(e){
  e.preventDefault(); $("login-error").textContent="";
  try {
    const r=await api("/api/login",{method:"POST",body:JSON.stringify({username:$("username").value.trim(),password:$("password").value})});
    token=r.token; sessionStorage.setItem("park-admin-token",token); showAdmin(); await loadAll();
  } catch(err){ $("login-error").textContent=err.message; }
}
async function loadAll(){
  try{
    const [p,n]=await Promise.all([api("/api/data?name=parks"),api("/api/data?name=notices")]);
    facilities=Array.isArray(p.data)?p.data:[]; notices=Array.isArray(n.data)?n.data:[];
    renderFacilities(); renderNotices();
    $("facility-status").textContent=`공원·시설 데이터 ${facilities.length.toLocaleString()}건을 불러왔습니다.`;
  }catch(e){alert("데이터를 불러오지 못했습니다: "+e.message);}
}
function renderFacilities(){
  const q=$("search").value.trim().toLowerCase();
  $("facility-rows").innerHTML=facilities.map((r,i)=>({...r,_i:i}))
    .filter(r=>[r.parkName,r.facilityName,r.category,r.parkType].join(" ").toLowerCase().includes(q))
    .slice(0,1000).map(r=>`<tr><td>${esc(r.parkType)}</td><td>${esc(r.parkName)}</td><td>${esc(r.category)}</td><td>${esc(r.facilityName)}</td><td>${esc(r.quantity??"")}</td><td><button class="small-btn" data-edit="${r._i}">수정</button> <button class="small-btn del" data-del="${r._i}">삭제</button></td></tr>`).join("");
  $("facility-rows").querySelectorAll("[data-edit]").forEach(b=>b.onclick=()=>editFacility(Number(b.dataset.edit)));
  $("facility-rows").querySelectorAll("[data-del]").forEach(b=>b.onclick=()=>{const i=Number(b.dataset.del);if(confirm("이 시설물 항목을 삭제할까요?")){facilities.splice(i,1);renderFacilities();}});
}
function editFacility(i=null){
  $("facility-form").hidden=false; $("facility-form").reset(); $("edit-index").value=i===null?"":String(i);
  $("form-title").textContent=i===null?"시설물 등록":"시설물 수정";
  const r=i===null?{}:facilities[i];
  $("f-type").value=r.parkType||"";$("f-park").value=r.parkName||"";$("f-address").value=r.address||"";
  $("f-category").value=r.category||"";$("f-name").value=r.facilityName||"";$("f-quantity").value=r.quantity??"";
  $("f-maker").value=r.manufacturer||"";$("f-usage").value=r.usage||"";$("f-image").value=r.imageUrl||"";
  $("facility-form").scrollIntoView({behavior:"smooth",block:"center"});
}
$("facility-form").addEventListener("submit",e=>{
  e.preventDefault();const i=$("edit-index").value;
  const record={parkType:$("f-type").value.trim(),parkName:$("f-park").value.trim(),address:$("f-address").value.trim(),category:$("f-category").value.trim(),facilityName:$("f-name").value.trim(),quantity:$("f-quantity").value,manufacturer:$("f-maker").value.trim(),usage:$("f-usage").value.trim(),imageUrl:$("f-image").value.trim()};
  if(i==="")facilities.push(record);else facilities[Number(i)]={...facilities[Number(i)],...record};
  $("facility-form").hidden=true;renderFacilities();
});
async function saveFacilities(){
  try{await api("/api/data",{method:"PUT",body:JSON.stringify({name:"parks",data:facilities})});$("facility-status").textContent="GitHub 저장 완료. Pages 반영까지 잠시 걸릴 수 있습니다.";alert("시설물 데이터가 GitHub에 저장되었습니다.");}
  catch(e){alert("저장 실패: "+e.message);}
}
function renderNotices(){
  $("notice-list").innerHTML=notices.map((n,i)=>`<div class="notice-item"><div><b>${esc(n.title)}</b><div class="muted">${esc(n.date)} · ${esc(n.body)}</div></div><button class="small-btn del" data-n-del="${i}">삭제</button></div>`).join("")||'<p class="muted">등록된 공지사항이 없습니다.</p>';
  $("notice-list").querySelectorAll("[data-n-del]").forEach(b=>b.onclick=()=>{notices.splice(Number(b.dataset.nDel),1);renderNotices();});
}
$("notice-form").addEventListener("submit",e=>{
  e.preventDefault();notices.unshift({title:$("notice-title").value.trim(),date:$("notice-date").value,body:$("notice-body").value.trim()});$("notice-form").reset();renderNotices();
});
async function saveNotices(){
  try{await api("/api/data",{method:"PUT",body:JSON.stringify({name:"notices",data:notices})});$("notice-status").textContent="GitHub 저장 완료";alert("공지사항이 GitHub에 저장되었습니다.");}
  catch(e){alert("저장 실패: "+e.message);}
}
async function loadAudit(){
  try{const r=await api("/api/audit");$("audit-list").innerHTML=(r.data||[]).map(x=>`<div class="audit-item"><b>${esc(x.action)} · ${esc(x.target)}</b><small>${esc(x.at)} / ${esc(x.username)} / ${esc(x.count)}건</small></div>`).join("")||"<p class='muted'>수정 이력이 없습니다.</p>";}
  catch(e){$("audit-list").textContent="이력 조회 실패: "+e.message;}
}
document.querySelectorAll(".tab").forEach(b=>b.onclick=()=>{
  document.querySelectorAll(".tab").forEach(x=>x.classList.toggle("active",x===b));
  ["facilities","notices","audit"].forEach(t=>$("panel-"+t).hidden=t!==b.dataset.tab);
  if(b.dataset.tab==="audit")loadAudit();
});
$("login-form").addEventListener("submit",login);
$("add").onclick=()=>editFacility(null);
$("cancel-edit").onclick=()=>$("facility-form").hidden=true;
$("save-facilities").onclick=saveFacilities;$("save-notices").onclick=saveNotices;
$("search").oninput=renderFacilities;$("refresh-audit").onclick=loadAudit;
$("logout").onclick=async()=>{try{await api("/api/logout",{method:"POST"});}catch{}token="";sessionStorage.removeItem("park-admin-token");showLogin();};
(async()=>{
  if(token){try{await api("/api/me");showAdmin();await loadAll();}catch{token="";sessionStorage.removeItem("park-admin-token");showLogin();}}
  else showLogin();
})();
