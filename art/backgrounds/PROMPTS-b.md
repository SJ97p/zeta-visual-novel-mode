<!-- doc-toc:start — 자동 생성(AI-Kit update_doc_toc.py). 직접 고치지 않는다. -->
**목차(행 범위)** — 전체를 읽지 말고 필요한 절만 행 범위로 읽는다.
- L45–54 설정과 자체 확인 범위
- L55–71 장소별 세 시간대 비교
  - L57–59 cafe
  - L60–62 street
  - L63–65 park
  - L66–68 throne
  - L69–71 forest
- L72–89 cafe-day — raw/cafe-day.png
  - L80–89 최종 지시문 전문
- L90–102 cafe-evening — raw/cafe-evening.png
  - L98–102 최종 지시문 전문
- L103–115 cafe-night — raw/cafe-night.png
  - L111–115 최종 지시문 전문
- L116–133 street-day — raw/street-day.png
  - L124–133 최종 지시문 전문
- L134–146 street-evening — raw/street-evening.png
  - L142–146 최종 지시문 전문
- L147–159 street-night — raw/street-night.png
  - L155–159 최종 지시문 전문
- L160–177 park-day — raw/park-day.png
  - L168–177 최종 지시문 전문
- L178–190 park-evening — raw/park-evening.png
  - L186–190 최종 지시문 전문
- L191–203 park-night — raw/park-night.png
  - L199–203 최종 지시문 전문
- L204–221 throne-day — raw/throne-day.png
  - L212–221 최종 지시문 전문
- L222–242 throne-evening — raw/throne-evening.png
  - L230–235 최종 지시문 전문
  - L236–242 탈락한 1차 시도 기록
- L243–256 throne-night — raw/throne-night.png
  - L251–256 최종 지시문 전문
- L257–274 forest-day — raw/forest-day.png
  - L265–274 최종 지시문 전문
- L275–287 forest-evening — raw/forest-evening.png
  - L283–287 최종 지시문 전문
- L288–301 forest-night — raw/forest-night.png
  - L296–301 최종 지시문 전문
<!-- doc-toc:end -->

﻿# 공용 배경 생성 묶음 B — 지시문과 생성 기록

## 설정과 자체 확인 범위
- 생성일: 2026-12-02. built-in `image_gen`, `transparent_background=false`. 별도 API/CLI 호출 없음.
- 기준: `PROMPTS.md`의 낮 생성·저녁/밤 편집 구조. 장소 문단과 장소에 해당하는 빛·물건 목록을 교체. 체육관 3장을 열어 선·셀화 색면·부드러운 명암과 빛 표현을 육안 비교함. 낮 생성에는 이미지 경로 인자를 넣지 않음. 프롬프트의 체육관 언급이 체육관 이미지 직접 전달을 뜻하지 않음.
- 저녁·밤 모두 해당 장소의 크롭 전 낮 원본 한 장만 `referenced_image_paths`로 전달. 저녁을 밤 입력으로 쓰지 않음.
- 모델·품질·seed·크기는 별도 도구 인자로 지정하지 않음. 크기 요청은 프롬프트에만 있음.
- System.Drawing으로 모든 장 동일 영역 `(x=4, y=2, width=1664, height=936)`을 무배율 크롭. 최종 1664×936, 정확한 16:9. 확대·색 보정 없음. 1672×941은 좌우4px·상2px·하3px, 거리 저녁 1671×941은 좌4px·우3px·상2px·하3px 제거.
- 도구 원본·탈락 이미지는 기본 생성 폴더에 보존. 프로젝트에는 최종 선택 PNG만 저장.
- 인물·읽을 수 있는 글자·포스터·브랜드 로고·워터마크, 뚜렷한 구조 붕괴·녹은 소품·비정상 반복·전면 빛 번짐을 육안으로 살핌. 뚜렷한 금지 요소는 발견하지 못함. 픽셀 단위 동일성과 작은 소품의 기하 정확성은 미검증.
- 상태: 생성·자체 확인 후 사용자 풍 판단 및 Claude 검토 대기. WebP 변환·public 연결은 이번 범위 밖.

## 장소별 세 시간대 비교

### cafe
카운터·선반·커피 장비, 뒤쪽 창과 창가 테이블, 앞쪽 의자 및 펜던트 위치를 세 장 대조. 주요 배치 유지. 낮은 창빛, 저녁은 주황 창빛과 긴 그림자, 밤은 따뜻한 펜던트와 어두운 창밖으로 구분.

### street
상점 외곽·차양, 빈 무늬 간판과 현수막, 전신주·전선·가로등, 앞쪽 입간판과 배수구를 대조. 주요 배치 유지. 밤 가로등과 상점 점등 확인. 작은 진열 상품은 색면 수준으로 읽히며 알아볼 수 있는 문자는 발견하지 못함. 낮에도 일부 램프가 밝게 표현되어 점등 여부가 모호하고, 저녁에는 상점 내부 조명이 일부 남음.

### park
왼쪽 큰 나무와 벤치 두 개, 오른쪽 가로등·체인 울타리, 중앙 화단·먼 건물 외곽을 대조. 주요 배치 유지. 밤 가로등 점등과 푸른 주변광 확인.

### throne
왕좌·계단·카펫 경계, 고딕 기둥·창 외곽, 촛대 두 개·벽 횃불 네 개를 대조. 주요 배치 유지. 저녁 1차는 색유리가 투명한 노을 하늘처럼 바뀌어 탈락. 2차는 색유리 표현 회복. 밤은 촛대·횃불 점화 확인. 색유리의 세부 색면 경계·그림자와 재질 질감은 시간대 사이 미세 차이가 남음. 벽의 추상 문양은 판타지 장식이며 글자나 상표는 아님.

### forest
왼쪽 큰 줄기·뿌리, 오른쪽 이끼 바위·보라색 꽃, 오솔길 굽이와 먼 나무를 대조. 주요 배치 유지. 밤 달빛·푸른 어둠과 소수의 작은 반딧불 발광 확인. 밤 하늘 틈에 달이 나타나는 조명 변화가 있음.

## cafe-day — raw/cafe-day.png
- 시도: 1회. 탈락 없음.
- 도구 출력 실측: 1672×941.
- 크롭: (4,2,1664,936), 저장 1664×936.
- 도구 원본: `C:\Users\SJ\.codex\generated_images\01a23289-41a9-7051-9a49-28d15751da3d\exec-8d509d31-1775-4f0e-ac08-de3d743ae472.png`
- 편집 입력: 없음 (신규 생성).
- 육안 비교: 위 cafe 절 참조.

### 최종 지시문 전문
```text
Use case: stylized-concept.
Asset type: original Japanese visual novel game background, single full-bleed landscape image, exact 16:9, request 3840x2160 or largest supported resolution, minimum 1536x864.
Create an empty contemporary Japanese neighborhood cafe interior in DAYTIME. The approved gym images are STYLE REFERENCES ONLY: take their hand-painted anime background art, cel-like planes, soft gradient colors and expressive sunlight; do not copy their architecture, composition or props.
Eye-level wide-angle view inside a modern Japanese neighborhood cafe, wooden counter, small tables and large street-facing windows. No menu boards or written signs. Make an original coherent architectural layout with clean straight perspective and restrained readable details. Keep the lower central third quiet and uncluttered, a broad gently shaded floor for character standing art overlay.
Style: clearly hand-painted Japanese romance visual novel / anime background, cel shading plus soft painted gradients, subtle brush texture, not photographic or 3D-rendered. Light is the protagonist: natural window sunbeams with controlled soft edges, luminous but restrained golden reflections on the cafe floor, warm light and softly cool shadows. Do not blow out windows or floor, retain color and detail.
No people, no writing, no letters, no signs, no posters, no logos, no watermark, no border or contact sheet. Avoid curved architecture, misaligned beams, bent window grids, melted fixtures, duplicated objects, mirror-like gloss, oversaturation, full-frame bloom. This daytime view will be the immutable geometry reference for evening and night variants.
```

## cafe-evening — raw/cafe-evening.png
- 시도: 1회. 탈락 없음.
- 도구 출력 실측: 1672×941.
- 크롭: (4,2,1664,936), 저장 1664×936.
- 도구 원본: `C:\Users\SJ\.codex\generated_images\01a23289-41a9-7051-9a49-28d15751da3d\exec-45a1ebd2-540d-4951-931c-eeb4c1862da0.png`
- 편집 입력: `C:\Users\SJ\.codex\generated_images\01a23289-41a9-7051-9a49-28d15751da3d\exec-8d509d31-1775-4f0e-ac08-de3d743ae472.png` (해당 장소 낮 원본).
- 육안 비교: 위 cafe 절 참조.

### 최종 지시문 전문
```text
Use case: lighting-weather. Edit the provided DAYTIME cafe image into EVENING. This input is the immutable architecture/composition target, not merely a style reference. Preserve exactly the same canvas size and landscape 16:9 framing, camera, perspective, crop, every window/mullion, counter, tables, chairs, pendant lamps, door and floor layout, all shelves, cups, coffee equipment and plants. Do not move, add or remove any object. Change only illumination and color: low orange sunset backlight through the same street-facing windows, longer window-frame shadows stretching across the floor, warm amber highlights and muted rose-violet shadows; retain readable restrained color without oversaturation. Pendant lamps off. Outside street and sky change only in lighting and sunset hue. Preserve the original Japanese visual novel anime hand-painted/cel-plus-soft-gradient style, no photographic or 3D-render appearance. Light is the protagonist but no blown-out windows, mirror gloss or full-frame bloom. Empty cafe, no text, no people, lower central third remains quiet for character overlay. Output one full-bleed PNG at the same resolution, no border, captions or collage.
```

## cafe-night — raw/cafe-night.png
- 시도: 1회. 탈락 없음.
- 도구 출력 실측: 1672×941.
- 크롭: (4,2,1664,936), 저장 1664×936.
- 도구 원본: `C:\Users\SJ\.codex\generated_images\01a23289-41a9-7051-9a49-28d15751da3d\exec-8b5cf505-9bc9-44b8-9214-3c68f0b13794.png`
- 편집 입력: `C:\Users\SJ\.codex\generated_images\01a23289-41a9-7051-9a49-28d15751da3d\exec-8d509d31-1775-4f0e-ac08-de3d743ae472.png` (해당 장소 낮 원본).
- 육안 비교: 위 cafe 절 참조.

### 최종 지시문 전문
```text
Use case: lighting-weather. Edit the provided DAYTIME cafe image into NIGHT. This input is the immutable architecture/composition target, not merely a style reference. Preserve exactly the same canvas size and landscape framing, camera, perspective, crop, every window/mullion, counter, tables, chairs, pendant lamps, door and floor layout, all shelves, cups, coffee equipment and plants. Do not move, add or remove any object. Change only lighting and color: deep cool blue night, dark street and subdued building silhouettes outside, no sunset orange and no daytime sunbeam shapes. Turn on the existing warm pendant lamps, providing small restrained pools of warm artificial light and gentle floor reflections. Cool blue ambient shadows keep the cafe visible; no crushing all details to black. The lower central cafe floor stays quiet, readable and dim enough for a visual novel character overlay. Preserve the hand-painted Japanese visual novel anime/cel-shaded-plus-soft-gradients art style, no photorealism or 3D rendering. No people, writing, signs, logos, watermark, glowing windows, excessive specular shine, oversaturation or full-frame bloom. One full-bleed PNG, same resolution, no border, captions or collage.
```

## street-day — raw/street-day.png
- 시도: 1회. 탈락 없음.
- 도구 출력 실측: 1672×941.
- 크롭: (4,2,1664,936), 저장 1664×936.
- 도구 원본: `C:\Users\SJ\.codex\generated_images\01a23289-41a9-7051-9a49-28d15751da3d\exec-67790a4c-71e1-4bf0-9805-a030ca7de165.png`
- 편집 입력: 없음 (신규 생성).
- 육안 비교: 위 street 절 참조.

### 최종 지시문 전문
```text
Use case: stylized-concept.
Asset type: original Japanese visual novel game background, single full-bleed landscape image, exact 16:9, request 3840x2160 or largest supported resolution, minimum 1536x864.
Create an empty contemporary Japanese shopping street in DAYTIME. The approved gym images are STYLE REFERENCES ONLY: take their hand-painted anime background art, cel-like planes, soft gradient colors and expressive sunlight; do not copy their architecture, composition or props.
Eye-level wide-angle view along a modern Japanese commercial street, shops on both sides, overhead utility wires and streetlamps. Every sign and banner is only a blank panel or abstract pattern, absolutely no writing. Make an original coherent architectural layout with clean straight perspective and restrained readable details. Keep the lower central third quiet and uncluttered, broad gently shaded empty pavement for character standing art overlay.
Style: clearly hand-painted Japanese romance visual novel / anime background, cel shading plus soft painted gradients, subtle brush texture, not photographic or 3D-rendered. Light is the protagonist: natural sunlight between buildings with controlled soft edges, luminous but restrained golden reflections on the pavement, warm light and softly cool shadows. Do not blow out windows or floor, retain color and detail.
All signs and banners must be blank or abstract patterns only. No people, no writing, no letters, no signs, no posters, no logos, no watermark, no border or contact sheet. Avoid curved architecture, misaligned beams, bent window grids, melted fixtures, duplicated objects, mirror-like gloss, oversaturation, full-frame bloom. This daytime view will be the immutable geometry reference for evening and night variants.
```

## street-evening — raw/street-evening.png
- 시도: 1회. 탈락 없음.
- 도구 출력 실측: 1671×941.
- 크롭: (4,2,1664,936), 저장 1664×936.
- 도구 원본: `C:\Users\SJ\.codex\generated_images\01a23289-41a9-7051-9a49-28d15751da3d\exec-559f0620-3e8f-42cd-8d05-742b918c134e.png`
- 편집 입력: `C:\Users\SJ\.codex\generated_images\01a23289-41a9-7051-9a49-28d15751da3d\exec-67790a4c-71e1-4bf0-9805-a030ca7de165.png` (해당 장소 낮 원본).
- 육안 비교: 위 street 절 참조.

### 최종 지시문 전문
```text
Use case: lighting-weather. Edit the provided DAYTIME street image into EVENING. This input is the immutable architecture/composition target, not merely a style reference. Preserve exactly the same canvas size and landscape 16:9 framing, camera, perspective, crop, every shopfront/window/mullion, blank sign panel, utility pole and wire, streetlamp, pavement and road layout, all awnings, banners, planters and plants. Do not move, add or remove any object. Change only illumination and color: low orange sunset backlight down the same street, longer building and pole shadows across the pavement, warm amber highlights and muted rose-violet shadows; retain readable restrained color without oversaturation. Streetlamps and shop lights off. Sky changes only in lighting and sunset hue. Preserve the original Japanese visual novel anime hand-painted/cel-plus-soft-gradient style, no photographic or 3D-render appearance. Light is the protagonist but no blown-out windows, mirror gloss or full-frame bloom. Empty street, no text, no people, lower central third remains quiet for character overlay. Output one full-bleed PNG at the same resolution, no border, captions or collage.
```

## street-night — raw/street-night.png
- 시도: 1회. 탈락 없음.
- 도구 출력 실측: 1672×941.
- 크롭: (4,2,1664,936), 저장 1664×936.
- 도구 원본: `C:\Users\SJ\.codex\generated_images\01a23289-41a9-7051-9a49-28d15751da3d\exec-34a01deb-655d-4f3b-86e3-8902873d4a06.png`
- 편집 입력: `C:\Users\SJ\.codex\generated_images\01a23289-41a9-7051-9a49-28d15751da3d\exec-67790a4c-71e1-4bf0-9805-a030ca7de165.png` (해당 장소 낮 원본).
- 육안 비교: 위 street 절 참조.

### 최종 지시문 전문
```text
Use case: lighting-weather. Edit the provided DAYTIME street image into NIGHT. This input is the immutable architecture/composition target, not merely a style reference. Preserve exactly the same canvas size and landscape framing, camera, perspective, crop, every shopfront/window/mullion, blank sign panel, utility pole and wire, streetlamp, pavement and road layout, all awnings, banners, planters and plants. Do not move, add or remove any object. Change only lighting and color: deep cool blue night, dark blue sky, no sunset orange and no daytime sunbeam shapes. Turn on the existing streetlamps and shop lights, providing small restrained pools of light and gentle pavement reflections. All sign panels remain completely devoid of text. Cool blue ambient shadows keep the street visible; no crushing all details to black. The lower central pavement stays quiet, readable and dim enough for a visual novel character overlay. Preserve the hand-painted Japanese visual novel anime/cel-shaded-plus-soft-gradients art style, no photorealism or 3D rendering. No people, writing, signs, logos, watermark, glowing windows, excessive specular shine, oversaturation or full-frame bloom. One full-bleed PNG, same resolution, no border, captions or collage.
```

## park-day — raw/park-day.png
- 시도: 1회. 탈락 없음.
- 도구 출력 실측: 1672×941.
- 크롭: (4,2,1664,936), 저장 1664×936.
- 도구 원본: `C:\Users\SJ\.codex\generated_images\01a23289-41a9-7051-9a49-28d15751da3d\exec-4ed077ac-1f05-402e-bdd9-ad51146f010d.png`
- 편집 입력: 없음 (신규 생성).
- 육안 비교: 위 park 절 참조.

### 최종 지시문 전문
```text
Use case: stylized-concept.
Asset type: original Japanese visual novel game background, single full-bleed landscape image, exact 16:9, request 3840x2160 or largest supported resolution, minimum 1536x864.
Create an empty contemporary Japanese city park in DAYTIME. The approved gym images are STYLE REFERENCES ONLY: take their hand-painted anime background art, cel-like planes, soft gradient colors and expressive sunlight; do not copy their architecture, composition or props.
Eye-level wide-angle view along a city park walking path, benches, mature trees and streetlamps, with distant building silhouettes. Make an original coherent spatial layout with clean straight perspective and restrained readable details. Keep the lower central third quiet and uncluttered, broad gently shaded path for character standing art overlay.
Style: clearly hand-painted Japanese romance visual novel / anime background, cel shading plus soft painted gradients, subtle brush texture, not photographic or 3D-rendered. Light is the protagonist: natural sunbeams through tree branches with controlled soft edges, luminous but restrained golden reflections on the path, warm light and softly cool shadows. Do not blow out windows or floor, retain color and detail.
No people, no writing, no letters, no signs, no posters, no logos, no watermark, no border or contact sheet. Avoid curved architecture, misaligned beams, bent window grids, melted fixtures, duplicated objects, mirror-like gloss, oversaturation, full-frame bloom. This daytime view will be the immutable geometry reference for evening and night variants.
```

## park-evening — raw/park-evening.png
- 시도: 1회. 탈락 없음.
- 도구 출력 실측: 1672×941.
- 크롭: (4,2,1664,936), 저장 1664×936.
- 도구 원본: `C:\Users\SJ\.codex\generated_images\01a23289-41a9-7051-9a49-28d15751da3d\exec-abc84e8f-0d6e-4ef4-82fb-87a263588d06.png`
- 편집 입력: `C:\Users\SJ\.codex\generated_images\01a23289-41a9-7051-9a49-28d15751da3d\exec-4ed077ac-1f05-402e-bdd9-ad51146f010d.png` (해당 장소 낮 원본).
- 육안 비교: 위 park 절 참조.

### 최종 지시문 전문
```text
Use case: lighting-weather. Edit the provided DAYTIME park image into EVENING. This input is the immutable architecture/composition target, not merely a style reference. Preserve exactly the same canvas size and landscape 16:9 framing, camera, perspective, crop, every tree/trunk/branch, bench, streetlamp, distant building silhouette, path edge and paving layout, all flower beds, edging stones, wooden posts and chains. Do not move, add or remove any object. Change only illumination and color: low orange sunset backlight between the same trees, longer tree and bench shadows stretching across the path, warm amber highlights and muted rose-violet shadows; retain readable restrained color without oversaturation. Streetlamps off. Foliage and sky change only in lighting and sunset hue. Preserve the original Japanese visual novel anime hand-painted/cel-plus-soft-gradient style, no photographic or 3D-render appearance. Light is the protagonist but no blown-out windows, mirror gloss or full-frame bloom. Empty park, no text, no people, lower central third remains quiet for character overlay. Output one full-bleed PNG at the same resolution, no border, captions or collage.
```

## park-night — raw/park-night.png
- 시도: 1회. 탈락 없음.
- 도구 출력 실측: 1672×941.
- 크롭: (4,2,1664,936), 저장 1664×936.
- 도구 원본: `C:\Users\SJ\.codex\generated_images\01a23289-41a9-7051-9a49-28d15751da3d\exec-a8c26c3f-296c-4ffd-b27e-f8335e0b6987.png`
- 편집 입력: `C:\Users\SJ\.codex\generated_images\01a23289-41a9-7051-9a49-28d15751da3d\exec-4ed077ac-1f05-402e-bdd9-ad51146f010d.png` (해당 장소 낮 원본).
- 육안 비교: 위 park 절 참조.

### 최종 지시문 전문
```text
Use case: lighting-weather. Edit the provided DAYTIME park image into NIGHT. This input is the immutable architecture/composition target, not merely a style reference. Preserve exactly the same canvas size and landscape framing, camera, perspective, crop, every tree/trunk/branch, bench, streetlamp, distant building silhouette, path edge and paving layout, all flower beds, edging stones, wooden posts and chains. Do not move, add or remove any object. Change only lighting and color: deep cool blue night, dark blue sky and subdued tree silhouettes, no sunset orange and no daytime sunbeam shapes. Turn on the existing park streetlamps, providing small restrained pools of warm-white artificial light along the path. Cool blue ambient shadows keep the park visible; no crushing all details to black. The lower central path stays quiet, readable and dim enough for a visual novel character overlay. Preserve the hand-painted Japanese visual novel anime/cel-shaded-plus-soft-gradients art style, no photorealism or 3D rendering. No people, writing, signs, logos, watermark, glowing windows, excessive specular shine, oversaturation or full-frame bloom. One full-bleed PNG, same resolution, no border, captions or collage.
```

## throne-day — raw/throne-day.png
- 시도: 1회. 탈락 없음.
- 도구 출력 실측: 1672×941.
- 크롭: (4,2,1664,936), 저장 1664×936.
- 도구 원본: `C:\Users\SJ\.codex\generated_images\01a23289-41a9-7051-9a49-28d15751da3d\exec-2ef628a6-ee21-4e79-bb22-f03f4bddc0f2.png`
- 편집 입력: 없음 (신규 생성).
- 육안 비교: 위 throne 절 참조.

### 최종 지시문 전문
```text
Use case: stylized-concept.
Asset type: original Japanese visual novel game background, single full-bleed landscape image, exact 16:9, request 3840x2160 or largest supported resolution, minimum 1536x864.
Create an empty fantasy demon king castle throne room in DAYTIME. The approved gym images are STYLE REFERENCES ONLY: take their hand-painted anime background art, cel-like planes, soft gradient colors and expressive sunlight; do not copy their architecture, composition or props.
Eye-level wide-angle view into a fantasy demon king throne room, an EMPTY throne raised on steps, red carpet, Gothic columns and stained-glass windows with abstract patterns containing no human figures. Existing unlit candle stands and wall torches flank the room for later night lighting. Make an original coherent architectural layout with clean straight perspective and restrained readable details. Keep the lower central third quiet and uncluttered, broad gently shaded stone floor and simple carpet for character standing art overlay. Daylight casts controlled colored light through stained glass.
Style: clearly hand-painted Japanese romance visual novel / anime background, cel shading plus soft painted gradients, subtle brush texture, not photographic or 3D-rendered. Light is the protagonist: natural stained-glass window sunbeams with controlled soft edges, luminous but restrained golden reflections on the stone floor, warm light and softly cool shadows. Do not blow out windows or floor, retain color and detail.
No people, no writing, no letters, no signs, no posters, no logos, no watermark, no border or contact sheet. Avoid curved architecture, misaligned beams, bent window grids, melted fixtures, duplicated objects, mirror-like gloss, oversaturation, full-frame bloom. This daytime view will be the immutable geometry reference for evening and night variants.
```

## throne-evening — raw/throne-evening.png
- 시도: 2회. 1차 탈락: 스테인드글라스가 노을 하늘처럼 바뀜. 2차 선택: 색유리 표현 회복, 세부 색면의 미세 차이는 남음.
- 도구 출력 실측: 1672×941.
- 크롭: (4,2,1664,936), 저장 1664×936.
- 도구 원본: `C:\Users\SJ\.codex\generated_images\01a23289-41a9-7051-9a49-28d15751da3d\exec-47d22b1a-6bc2-4dda-a02a-f338d40b6920.png`
- 편집 입력: `C:\Users\SJ\.codex\generated_images\01a23289-41a9-7051-9a49-28d15751da3d\exec-2ef628a6-ee21-4e79-bb22-f03f4bddc0f2.png` (해당 장소 낮 원본).
- 육안 비교: 위 throne 절 참조.

### 최종 지시문 전문
```text
Use case: lighting-weather. Edit the provided DAYTIME throne room image into EVENING. This input is the immutable architecture/composition target, not merely a style reference. Preserve exactly the same canvas size and landscape 16:9 framing, camera, perspective, crop, every column/arch/window/mullion and stained-glass pattern, empty throne, steps, carpet, candle stand, wall torch and stone floor layout, all wall banners and their abstract decorative motifs. Do not move, add or remove any object. Change only illumination and color: low red-orange sunset backlight through the same stained-glass windows, longer window-frame shadows stretching across the stone floor and carpet, warm amber highlights and muted rose-violet shadows; retain readable restrained color without oversaturation. Candle stands and torches unlit. Outside sky changes only in lighting and sunset hue. Preserve the original Japanese visual novel anime hand-painted/cel-plus-soft-gradient style, no photographic or 3D-render appearance. Light is the protagonist but no blown-out windows, mirror gloss or full-frame bloom. Empty throne room, no text, no people, lower central third remains quiet for character overlay. Output one full-bleed PNG at the same resolution, no border, captions or collage.
Critical correction: the windows are OPAQUE COLORED STAINED GLASS, NOT transparent views of sky. Preserve each individual pink, lilac, cream and rose glass shard and its exact lead boundary from the DAYTIME input. Do not replace the panes with sunset clouds or an outdoor scene. Only darken and warm the original glass colors with evening illumination. Preserve the glass material and colored-shard pattern absolutely.
```

### 탈락한 1차 시도 기록
- 출력: `C:\Users\SJ\.codex\generated_images\01a23289-41a9-7051-9a49-28d15751da3d\exec-acdbf6aa-8920-452a-a466-006aa5c11b15.png`
- 탈락 이유: 낮의 색유리 색면이 투명한 노을 하늘로 바뀜. 동일한 낮 원본을 다시 입력하고 색유리 보존 조건을 강화함.
```text
Use case: lighting-weather. Edit the provided DAYTIME throne room image into EVENING. This input is the immutable architecture/composition target, not merely a style reference. Preserve exactly the same canvas size and landscape 16:9 framing, camera, perspective, crop, every column/arch/window/mullion and stained-glass pattern, empty throne, steps, carpet, candle stand, wall torch and stone floor layout, all wall banners and their abstract decorative motifs. Do not move, add or remove any object. Change only illumination and color: low red-orange sunset backlight through the same stained-glass windows, longer window-frame shadows stretching across the stone floor and carpet, warm amber highlights and muted rose-violet shadows; retain readable restrained color without oversaturation. Candle stands and torches unlit. Outside sky changes only in lighting and sunset hue. Preserve the original Japanese visual novel anime hand-painted/cel-plus-soft-gradient style, no photographic or 3D-render appearance. Light is the protagonist but no blown-out windows, mirror gloss or full-frame bloom. Empty throne room, no text, no people, lower central third remains quiet for character overlay. Output one full-bleed PNG at the same resolution, no border, captions or collage.
```

## throne-night — raw/throne-night.png
- 시도: 1회. 탈락 없음.
- 도구 출력 실측: 1672×941.
- 크롭: (4,2,1664,936), 저장 1664×936.
- 도구 원본: `C:\Users\SJ\.codex\generated_images\01a23289-41a9-7051-9a49-28d15751da3d\exec-e90d1942-0c9a-4e2c-b27f-3c643f590ed9.png`
- 편집 입력: `C:\Users\SJ\.codex\generated_images\01a23289-41a9-7051-9a49-28d15751da3d\exec-2ef628a6-ee21-4e79-bb22-f03f4bddc0f2.png` (해당 장소 낮 원본).
- 육안 비교: 위 throne 절 참조.

### 최종 지시문 전문
```text
Use case: lighting-weather. Edit the provided DAYTIME throne room image into NIGHT. This input is the immutable architecture/composition target, not merely a style reference. Preserve exactly the same canvas size and landscape framing, camera, perspective, crop, every column/arch/window/mullion and stained-glass pattern, empty throne, steps, carpet, candle stand, wall torch and stone floor layout, all wall banners and their abstract decorative motifs. Do not move, add or remove any object. Change only lighting and color: deep cool blue night, dark blue sky beyond stained glass, no sunset orange and no daytime sunbeam shapes. Light the existing candle stands and wall torches with restrained warm flames, complemented by cool moonlight through the same windows. Keep the empty throne and architecture readable in cool ambient shadows; no crushing all details to black. The lower central carpet and stone floor stays quiet, readable and dim enough for a visual novel character overlay. Preserve the hand-painted Japanese visual novel anime/cel-shaded-plus-soft-gradients art style, no photorealism or 3D rendering. No people, writing, signs, logos, watermark, glowing windows, excessive specular shine, oversaturation or full-frame bloom. One full-bleed PNG, same resolution, no border, captions or collage.
Critical invariant: windows are opaque colored stained glass, not clear windows. Preserve each original colored glass shard and lead boundary, merely dimmed and cooled at night. No transparent outdoor views, no clouds replacing glass. Existing wall torches and candles receive flames only; do not redesign their fixtures.
```

## forest-day — raw/forest-day.png
- 시도: 1회. 탈락 없음.
- 도구 출력 실측: 1672×941.
- 크롭: (4,2,1664,936), 저장 1664×936.
- 도구 원본: `C:\Users\SJ\.codex\generated_images\01a23289-41a9-7051-9a49-28d15751da3d\exec-8af165b9-60c7-40ac-ae7d-2d240c9a68d9.png`
- 편집 입력: 없음 (신규 생성).
- 육안 비교: 위 forest 절 참조.

### 최종 지시문 전문
```text
Use case: stylized-concept.
Asset type: original Japanese visual novel game background, single full-bleed landscape image, exact 16:9, request 3840x2160 or largest supported resolution, minimum 1536x864.
Create an empty deep fantasy forest path in DAYTIME. The approved gym images are STYLE REFERENCES ONLY: take their hand-painted anime background art, cel-like planes, soft gradient colors and expressive sunlight; do not copy their architecture, composition or props.
Eye-level wide-angle view along a winding path through a deep fantasy forest, large old trees, moss, and controlled shafts of sunlight filtering through the leafy canopy. Make an original coherent spatial layout with restrained readable details and believable trees and roots. Keep the lower central third quiet and uncluttered, broad gently shaded earthen path for character standing art overlay.
Style: clearly hand-painted Japanese romance visual novel / anime background, cel shading plus soft painted gradients, subtle brush texture, not photographic or 3D-rendered. Light is the protagonist: natural canopy sunbeams with controlled soft edges, luminous but restrained golden reflections on the earthen path, warm light and softly cool shadows. Do not blow out windows or floor, retain color and detail.
No people, no writing, no letters, no signs, no posters, no logos, no watermark, no border or contact sheet. Avoid curved architecture, misaligned beams, bent window grids, melted fixtures, duplicated objects, mirror-like gloss, oversaturation, full-frame bloom. This daytime view will be the immutable geometry reference for evening and night variants.
```

## forest-evening — raw/forest-evening.png
- 시도: 1회. 탈락 없음.
- 도구 출력 실측: 1672×941.
- 크롭: (4,2,1664,936), 저장 1664×936.
- 도구 원본: `C:\Users\SJ\.codex\generated_images\01a23289-41a9-7051-9a49-28d15751da3d\exec-e1b098c4-8d28-4446-8e21-e1a93282b514.png`
- 편집 입력: `C:\Users\SJ\.codex\generated_images\01a23289-41a9-7051-9a49-28d15751da3d\exec-8af165b9-60c7-40ac-ae7d-2d240c9a68d9.png` (해당 장소 낮 원본).
- 육안 비교: 위 forest 절 참조.

### 최종 지시문 전문
```text
Use case: lighting-weather. Edit the provided DAYTIME forest image into EVENING. This input is the immutable architecture/composition target, not merely a style reference. Preserve exactly the same canvas size and landscape 16:9 framing, camera, perspective, crop, every tree/trunk/branch/root, mossy rock, leaf canopy opening, path edge and ground layout, all flowers, ferns and ground plants. Do not move, add or remove any object. Change only illumination and color: low orange sunset backlight filtering through the same canopy openings, longer tree shadows stretching across the path, warm amber highlights and muted rose-violet shadows; retain readable restrained color without oversaturation. Foliage and sky change only in lighting and sunset hue. Preserve the original Japanese visual novel anime hand-painted/cel-plus-soft-gradient style, no photographic or 3D-render appearance. Light is the protagonist but no blown-out windows, mirror gloss or full-frame bloom. Empty forest, no text, no people, lower central third remains quiet for character overlay. Output one full-bleed PNG at the same resolution, no border, captions or collage.
```

## forest-night — raw/forest-night.png
- 시도: 1회. 탈락 없음.
- 도구 출력 실측: 1672×941.
- 크롭: (4,2,1664,936), 저장 1664×936.
- 도구 원본: `C:\Users\SJ\.codex\generated_images\01a23289-41a9-7051-9a49-28d15751da3d\exec-0bc30125-da66-4b1d-a77e-30e86fa67e08.png`
- 편집 입력: `C:\Users\SJ\.codex\generated_images\01a23289-41a9-7051-9a49-28d15751da3d\exec-8af165b9-60c7-40ac-ae7d-2d240c9a68d9.png` (해당 장소 낮 원본).
- 육안 비교: 위 forest 절 참조.

### 최종 지시문 전문
```text
Use case: lighting-weather. Edit the provided DAYTIME forest image into NIGHT. This input is the immutable architecture/composition target, not merely a style reference. Preserve exactly the same canvas size and landscape framing, camera, perspective, crop, every tree/trunk/branch/root, mossy rock, leaf canopy opening, path edge and ground layout, all flowers, ferns and ground plants. Do not move, add or remove any object. Change only lighting and color: deep cool blue night, dark blue sky through the same canopy openings, no sunset orange and no daytime sunbeam shapes. Use gentle moonlight and blue darkness; only a few tiny fireflies may glow subtly beside the path, without adding any other objects or artificial lights. Cool blue ambient shadows keep the forest visible; no crushing all details to black. The lower central earthen path stays quiet, readable and dim enough for a visual novel character overlay. Preserve the hand-painted Japanese visual novel anime/cel-shaded-plus-soft-gradients art style, no photorealism or 3D rendering. No people, writing, signs, logos, watermark, glowing windows, excessive specular shine, oversaturation or full-frame bloom. One full-bleed PNG, same resolution, no border, captions or collage.
```

