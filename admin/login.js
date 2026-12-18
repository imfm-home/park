// 데모용 프론트엔드 로그인입니다. 운영 환경에서는 Supabase Auth 등 서버 인증으로 교체하세요.
const DEMO_ADMIN_ID='admin';
const DEMO_ADMIN_PASSWORD='park1234';
const SESSION_KEY='park-admin-demo-session';
const loginScreen=document.getElementById('login-screen');
const adminApp=document.getElementById('admin-app');
function showAdmin(){loginScreen.classList.add('hidden');adminApp.classList.remove('hidden');}
function showLogin(){adminApp.classList.add('hidden');loginScreen.classList.remove('hidden');}
if(sessionStorage.getItem(SESSION_KEY)==='1')showAdmin();
document.getElementById('login-form').addEventListener('submit',e=>{e.preventDefault();const id=document.getElementById('login-id').value.trim();const pw=document.getElementById('login-password').value;const err=document.getElementById('login-error');if(id===DEMO_ADMIN_ID&&pw===DEMO_ADMIN_PASSWORD){sessionStorage.setItem(SESSION_KEY,'1');err.textContent='';showAdmin();}else{err.textContent='아이디 또는 비밀번호가 올바르지 않습니다.';}});
document.getElementById('logout-btn').addEventListener('click',()=>{sessionStorage.removeItem(SESSION_KEY);showLogin();});
