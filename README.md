[README.md](https://github.com/user-attachments/files/36484384/README.md)
# 공원관리 시스템 (GitHub Pages + VWorld 2D)

## 구성
- `/` : 시민용 공원 현황 및 일반 2D 지도
- `/admin/` : 관리자 화면(현재 브라우저 데모 로그인)
- 단계별 이용시설 조회 및 시설물 사용 안내 팝업
- 공원 데이터: `data/parks.json`

## VWorld API 키를 GitHub 저장소에 올리지 않고 배포하기

1. [VWorld](https://www.vworld.kr/)에서 2D 지도 API 인증키를 발급받습니다.
2. VWorld 인증키 설정에서 실제 GitHub Pages 도메인(예: `https://계정명.github.io`)을 등록합니다. 프로젝트 페이지라면 `https://계정명.github.io/저장소명`에서 사용하는 호스트/도메인 등록 조건을 VWorld 안내에 맞춰 확인하세요.
3. GitHub 저장소에서 **Settings → Secrets and variables → Actions → New repository secret**을 선택합니다.
4. Name에 `VWORLD_API_KEY`, Secret에 발급받은 키를 입력하고 저장합니다.
5. 저장소 **Settings → Pages → Build and deployment → Source**를 **GitHub Actions**로 변경합니다.
6. `main` 브랜치에 이 프로젝트 파일을 push합니다. `.github/workflows/deploy.yml`이 실행되어 배포 시점에만 `config.js`를 생성합니다.
7. Actions 탭에서 배포가 성공했는지 확인합니다.

### 키 보안에 대한 중요 안내
- 실제 API 키는 저장소 소스, 커밋, `config.js`에 포함하지 않습니다. `config.js`는 `.gitignore`에 등록되어 있습니다.
- GitHub Actions Secret은 저장소 코드/커밋에 키를 저장하지 않게 해줍니다.
- **하지만 VWorld 지도 SDK는 브라우저에서 직접 호출되므로, 배포된 사이트를 이용하는 사람은 개발자 도구/네트워크 요청에서 키를 확인할 수 있습니다.** 따라서 이것은 GitHub 저장소 노출 방지이지, 방문자에 대한 완전한 비밀 보장은 아닙니다.
- VWorld 인증키에는 허용 도메인 제한을 적용하고 사용량을 모니터링하세요. 키를 완전히 숨기려면 서버 프록시가 필요합니다.

## 지도 마커 및 주소
현재 원본 엑셀에는 위도/경도 좌표가 없어, 주소는 공원 목록과 상세 정보에 표시되지만 지도 위 마커는 아직 표시되지 않습니다. `data/parks.json`의 공원 레코드에 `lat`, `lon` 값을 추가하면 해당 공원에 마커가 표시됩니다. 좌표는 주소를 지오코딩해 한 번 변환한 뒤 JSON에 저장하는 방식이 적합합니다. 지도 타일 호출과 주소 지오코딩은 별도 기능/API입니다.

## 로컬 실행
브라우저에서 `index.html`을 직접 열기보다 다음 명령을 실행하세요.
```bash
python -m http.server 8000
```
`config.js`가 없으면 로컬 지도 SDK는 로드되지 않습니다. 키를 테스트하려면 로컬에서만 `config.js`를 만들고 절대 커밋하지 마세요.

## 관리자 인증/데이터 저장 주의
관리자 로그인은 프론트엔드 데모 수준이며 보안 인증이 아닙니다. 수정 내용도 현재 브라우저 localStorage에만 저장됩니다. 실제 운영 시에는 서버 측 인증 및 공용 DB/API를 연결해야 합니다.
