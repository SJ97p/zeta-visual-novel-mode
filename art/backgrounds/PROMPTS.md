# 공용 배경 생성 기준 — 학교 체육관 시험

## 설정과 재사용
- 생성일: 2026-12-02. built-in image_gen 사용, transparent_background=false. 별도 API/CLI 호출 없음.
- 사용자 첨부 2장은 풍 참고용이며 저장소에 복사하지 않음. 최초 생성은 첨부를 프롬프트에서 언급하되 도구의 이미지 경로 인자 없이 호출했으므로 참고 이미지 전달 강도를 보장하지 않음. 최종 풍은 사용자 판단 대상.
- 낮 신규 생성 후 저녁·밤 각각 낮 원본을 referenced_image_paths 한 장으로 전달. 저녁을 밤 입력으로 사용하지 않음.
- 모델·품질·seed·크기는 별도 도구 인자가 없어 지정하지 않음. 크기는 프롬프트로 요청했으나 실측 출력은 모두 1672×941.
- 저장 시 System.Drawing으로 동일 영역 (x=4,y=2,width=1664,height=936)을 무배율 크롭. 좌우 각 4px, 상단 2px, 하단 3px 제거. 정확한 16:9, 최소 1536×864 충족. 추가 색·조명 보정 없음. 도구 생성 원본은 기본 생성 폴더에 보존.
- 향후 장소별로 낮 원본을 먼저 확정하고 두 시간대를 같은 낮 원본에서 직접 편집. 장소만 교체하고 풍·화면 배치·금지 사항·편집 불변 조건 유지. 출력 크기를 실측하고 장소별 세 장에 동일 크롭 적용. 결정적인 재현은 보장하지 않음.
- 1920×1080/WebP 변환, public/ 연결, 나머지 30장 생성은 사용자 승인 후 별도 작업.

## 낮 — raw/gym-day.png
- 시도: 1회. 탈락 없음. 재생성 없음.
- 도구 출력: C:/Users/SJ/.codex/generated_images/01a23283-274e-70a2-9fa7-4522d0e74b7d/exec-7e2af838-f08b-4723-8f2f-5cdfac9ae135.png
- 육안 검사: 햇빛과 바닥 반사, 중앙 하단 빈 바닥 확인. 주요 창틀·트러스·골대에 뚜렷한 휨이나 붕괴 없음. 인물·글자·녹은 소품·이상한 반복·전면 백색 번짐은 발견하지 못함.

### 최종 지시문 전문
```text
Use case: stylized-concept.
Asset type: original Japanese visual novel game background, single full-bleed landscape image, exact 16:9, request 3840x2160 or largest supported resolution, minimum 1536x864.
Create an empty contemporary Japanese school gymnasium in DAYTIME. The two user-attached contact sheets are STYLE REFERENCES ONLY: take their hand-painted anime background art, cel-like planes, soft gradient colors and expressive sunlight; do not copy any thumbnail's architecture, composition or props. The ruined gym reference only informs painting technique; this gym is clean and maintained.
Eye-level wide-angle view across an empty wooden basketball court toward the far end wall, with a modest side gallery and high rectangular windows. Make an original coherent architectural layout. Use restrained readable structural detail, clean straight perspective lines, consistent windows, simple intact ceiling trusses and believable basketball backboard and hoop. No stage is necessary. Keep the lower central third quiet and uncluttered, a broad area of gently shaded wood floor where character standing art can overlay. Court markings restrained.
Style: clearly hand-painted Japanese romance visual novel / anime background, cel shading plus soft painted gradients, subtle brush texture, not photographic or 3D-rendered. Light is the protagonist: natural high-window sunbeams with controlled soft edges, luminous but restrained golden reflections on the wooden floor, warm light and softly cool shadows. Do not blow out windows or floor, retain color and detail.
No people, no writing, no letters, no signs, no posters, no logos, no watermark, no border or contact sheet. Avoid curved architecture, misaligned beams, bent window grids, melted fixtures, duplicated objects, mirror-like gloss, oversaturation, full-frame bloom. This daytime view will be the immutable geometry reference for evening and night variants.
```

## 저녁 — raw/gym-evening.png
- 시도: 1회. 탈락 없음. 재생성 없음.
- 도구 출력: C:/Users/SJ/.codex/generated_images/01a23283-274e-70a2-9fa7-4522d0e74b7d/exec-a5a85727-1fa6-4716-a26e-bc6e21a0da67.png
- 육안 검사: 주황 역광·어두운 자주색 그림자 확인. 주요 구조 위치 유지. 일부 그림자 방향은 낮과 유사하며 색·광량 변화가 더 큼. 인물·글자·녹은 소품·이상한 반복·전면 백색 번짐은 발견하지 못함.

### 최종 지시문 전문
```text
Use case: lighting-weather. Edit the provided DAYTIME gym image into EVENING. This input is the immutable architecture/composition target, not merely a style reference. Preserve exactly the same canvas size and landscape 16:9 framing, camera, perspective, crop, every beam/window/mullion, gallery railing, four hanging ceiling fixtures, basketball hoop/backboard/net, two rear doors, ventilation grilles, all court markings and wooden plank layout. Do not move, add or remove any object. Change only illumination and color: low orange sunset backlight through the same high side windows, longer window-frame shadows stretching across the floor, warm amber highlights and muted rose-violet shadows; retain readable restrained color without oversaturation. Ceiling lamps off. Outside foliage and sky change only in lighting and sunset hue. Preserve the original Japanese visual novel anime hand-painted/cel-plus-soft-gradient style, no photographic or 3D-render appearance. Light is the protagonist but no blown-out windows, mirror gloss or full-frame bloom. Empty gym, no text, no people, lower central third remains quiet for character overlay. Output one full-bleed PNG at the same resolution, no border, captions or collage.
```

## 밤 — raw/gym-night.png
- 시도: 1회. 탈락 없음. 재생성 없음.
- 도구 출력: C:/Users/SJ/.codex/generated_images/01a23283-274e-70a2-9fa7-4522d0e74b7d/exec-801c5a64-27a4-4c5a-a688-aaaa184b9886.png
- 육안 검사: 푸른 톤, 기존 등 4개 중 앞쪽 2개 점등, 국소 바닥 반사 확인. 낮의 강한 햇빛 모양 제거. 주요 구조 위치 유지. 인물·글자·녹은 소품·이상한 반복·전면 백색 번짐은 발견하지 못함.

### 최종 지시문 전문
```text
Use case: lighting-weather. Edit the provided DAYTIME gym image into NIGHT. This input is the immutable architecture/composition target, not merely a style reference. Preserve exactly the same canvas size and landscape framing, camera, perspective, crop, every beam/window/mullion, gallery railing, all four hanging ceiling fixtures, basketball hoop/backboard/net, two rear doors, ventilation grilles, all court markings and wooden plank layout. Do not move, add or remove any object. Change only lighting and color: deep cool blue night, dark blue sky and subdued tree silhouettes outside, no sunset orange and no daytime sunbeam shapes. Turn on ONLY TWO of the four existing hanging ceiling lamps, providing small restrained pools of cool-white artificial light and gentle reflections on the wood. The other two fixtures remain present and off. Cool blue ambient shadows keep the gym visible; no crushing all details to black. The lower central floor stays quiet, readable and dim enough for a visual novel character overlay. Preserve the hand-painted Japanese visual novel anime/cel-shaded-plus-soft-gradients art style, no photorealism or 3D rendering. No people, writing, signs, logos, watermark, glowing windows, excessive specular shine, oversaturation or full-frame bloom. One full-bleed PNG, same resolution, no border, captions or collage.
```

## 비교와 한계
- 세 장의 골대 외곽과 지지대, 두 문, 좌측 난간 끝, 창틀, 천장 트러스·등, 코트 선을 육안 대조. 주요 구도와 배치 유지, 시간대별 빛·색 변화 확인.
- 픽셀 단위 동일성, 물리적인 건축·코트 규격까지 검증하지 않음. 미세한 선·질감 차이는 있을 수 있음.
- 저녁 그림자의 변화 폭, 반사 강도와 참고 이미지에 대한 풍 적합성은 사용자 판단 필요.
- 상태: 생성·자체 검사 완료, 사용자 풍 승인 대기.
