# 공용 배경 생성 묶음 A — 프롬프트와 검사 기록

## 설정과 재사용

- 생성일: 2026-12-02. built-in `image_gen`, `transparent_background=false`. 별도 API/CLI 사용 없음.
- 기준: `PROMPTS.md`의 낮 풍·빛·금지 문단을 유지하고 장소 설명을 교체. 저녁·밤은 같은 편집 구조에서 장소 물건 목록과 조명을 교체했다.
- 최초 낮 신규 생성에는 이미지 경로 인자를 넣지 않았다. 승인된 `raw/gym-*.png` 세 장을 열어 선·채색·그라데이션을 육안 비교했다. 기존 사용자 첨부 이미지를 이번 호출에 전달하지 않았다.
- 장소별 저녁·밤은 각각 해당 장소의 **크롭 전 낮 원본 한 장**을 `referenced_image_paths`로 전달했다. 저녁을 밤 입력으로 쓰지 않았다.
- 15장 모두 도구 출력 실측 1672×941. System.Drawing으로 동일 영역 `(x=4,y=2,width=1664,height=936)`을 무배율 크롭: 좌우 각 4px, 상단 2px, 하단 3px 제거. 저장 1664×936, 정확한 16:9. 확대·색 보정 없음. 생성 원본은 기본 생성 폴더에 보존했다.
- 도구에 모델·seed·품질·크기 전용 인자가 없어 별도 지정하지 않았다. 프롬프트 해상도 요청과 실제 출력은 다르다. 최종 1920×1080/WebP·public 연결은 Claude 담당이다.
- 상태: 생성·자체 검사 수행, Claude 검토 및 사용자 풍 판단 대기.

## 장소별 구도 비교와 한계

- `classroom`: 책상·의자 줄, 중앙 통로, 칠판·교탁, 창틀·커튼, 네 형광등과 우측 문 위치를 세 장에서 비교했다. 주요 배치와 시점 유지. 밤은 형광등이 꺼진 푸른 달빛. 달은 밤 하늘에 나타나며 창밖 수목 세부와 미세 질감은 달라질 수 있다.
- `hallway`: 좌측 창틀, 우측 미닫이문·손잡이, 기둥·천장 보, 소방함, 소실점과 바닥 경계를 세 장에서 비교했다. 주요 배치 유지. 밤은 기존 붉은 비상등 두 곳과 끝쪽 희미한 천장등만 켜져 있다.
- `rooftop`: 펜스 기둥, 물탱크·지지대, 사다리, 출입구 문·창, 바닥 이음선과 도시 외곽을 세 장에서 비교했다. 주요 구조 위치와 하늘 비중 유지. 저녁은 노을·긴 펜스 그림자, 밤은 별·달·작은 도시 불빛. 밤 구름과 하늘 천체는 변화한다.
- `living`: 소파·쿠션, 낮은 탁자와 화분, TV·TV장, 천장등·스탠드, 베란다 창틀·커튼과 출입문 위치를 세 장에서 비교했다. 주요 배치 유지. 밤은 기존 천장등과 스탠드가 따뜻하게 켜지고 TV는 꺼져 있다.
- `bedroom`: 침대·침구 외곽, 책상·의자·스탠드, 책장·책, 창틀·커튼, 협탁·화분·에어컨 위치를 세 장에서 비교했다. 주요 배치 유지. 밤은 책상 스탠드 하나와 푸른 달빛. 책등은 제목 없이 단순하게 보인다.

- 체육관 표본과 비교해 얇은 구조선, 셀화 면과 부드러운 그라데이션, 절제한 표면 질감 및 시간대 색 대비를 확인했다. 풍 적합성은 사용자 판단이 남는다.
- 15장 각각 생성 결과를 육안 검사했다. 뚜렷한 인물·읽을 수 있는 글자·간판·포스터·로고, 휘거나 붕괴한 주요 구조, 녹은 소품, 이상한 반복, 전면 빛 번짐은 발견하지 못했다.
- 정밀 건축 검증·OCR·픽셀 단위 구도 검증은 하지 않았다. 미세 선·책등·침구·수목·철망·질감까지 동일함을 보장하지 않는다. 실제 장면 전환 시 차이가 눈에 띄는지는 사용자 확인 필요.
- 모든 장 첫 시도 채택(각 1회, 총 15회), 탈락·재생성 없음.

## classroom-day — raw/classroom-day.png

- 시도: 1회. 탈락 이유: 없음. 재생성 없음.
- 도구 출력: `C:/Users/SJ/.codex/generated_images/01a23289-413f-7dd3-be9a-15ef15674f00/exec-3f9ad0c1-85ba-41dc-a1d9-01701abcb646.png`
- 편집 입력: 없음 — 신규 생성
- 실측 출력: 1672×941. 크롭: (4,2,1664,936). 저장: 1664×936 PNG.
- 육안 확인: 책상·의자 줄, 중앙 통로, 칠판·교탁, 창틀·커튼, 네 형광등과 우측 문 위치를 세 장에서 비교했다. 주요 배치와 시점 유지. 밤은 형광등이 꺼진 푸른 달빛. 달은 밤 하늘에 나타나며 창밖 수목 세부와 미세 질감은 달라질 수 있다.

### 최종 지시문 전문

```text
Use case: stylized-concept.
Asset type: original Japanese visual novel game background, single full-bleed landscape image, exact 16:9, request 3840x2160 or largest supported resolution, minimum 1536x864.
Create an empty contemporary Japanese high school classroom in DAYTIME.
Eye-level wide-angle view from the back of an empty contemporary Japanese high school classroom toward the front blank chalkboard. Neatly aligned desks and chairs, one entire left wall of rectangular windows, coherent straight perspective, simple intact furniture. Keep the lower central third quiet and uncluttered, with a clear gently shaded aisle/floor area where character standing art can overlay. No writing anywhere.
Style: clearly hand-painted Japanese romance visual novel / anime background, cel shading plus soft painted gradients, subtle brush texture, not photographic or 3D-rendered. Light is the protagonist: natural high-window sunbeams with controlled soft edges, luminous but restrained golden reflections on the wooden floor, warm light and softly cool shadows. Do not blow out windows or floor, retain color and detail.
No people, no writing, no letters, no signs, no posters, no logos, no watermark, no border or contact sheet. Avoid curved architecture, misaligned beams, bent window grids, melted fixtures, duplicated objects, mirror-like gloss, oversaturation, full-frame bloom. This daytime view will be the immutable geometry reference for evening and night variants.
```

## classroom-evening — raw/classroom-evening.png

- 시도: 1회. 탈락 이유: 없음. 재생성 없음.
- 도구 출력: `C:/Users/SJ/.codex/generated_images/01a23289-413f-7dd3-be9a-15ef15674f00/exec-9fcd00a7-a0ab-4aa4-b0d7-dd9b031ba4c3.png`
- 편집 입력: `C:/Users/SJ/.codex/generated_images/01a23289-413f-7dd3-be9a-15ef15674f00/exec-3f9ad0c1-85ba-41dc-a1d9-01701abcb646.png` (같은 장소의 낮 원본)
- 실측 출력: 1672×941. 크롭: (4,2,1664,936). 저장: 1664×936 PNG.
- 육안 확인: 책상·의자 줄, 중앙 통로, 칠판·교탁, 창틀·커튼, 네 형광등과 우측 문 위치를 세 장에서 비교했다. 주요 배치와 시점 유지. 밤은 형광등이 꺼진 푸른 달빛. 달은 밤 하늘에 나타나며 창밖 수목 세부와 미세 질감은 달라질 수 있다.

### 최종 지시문 전문

```text
Use case: lighting-weather. Edit the provided DAYTIME classroom image into EVENING. This input is the immutable architecture/composition target, not merely a style reference. Preserve exactly the same canvas size and landscape 16:9 framing, camera, perspective, crop, every desk/chair and leg, blank chalkboard and frame, lectern, all four ceiling fluorescent fixtures, speaker, doors, window/mullion, curtain and wooden plank layout. Do not move, add or remove any object. Change only illumination and color: low orange sunset backlight through the same windows, longer window-frame shadows stretching across the floor, warm amber highlights and muted rose-violet shadows; retain readable restrained color without oversaturation. Ceiling lamps and other artificial lights off. Outside foliage and sky change only in lighting and sunset hue. Preserve the original Japanese visual novel anime hand-painted/cel-plus-soft-gradient style, no photographic or 3D-render appearance. Light is the protagonist but no blown-out windows, mirror gloss or full-frame bloom. Empty classroom, no text, no people, lower central third remains quiet for character overlay. Output one full-bleed PNG at the same resolution, no border, captions or collage.
```

## classroom-night — raw/classroom-night.png

- 시도: 1회. 탈락 이유: 없음. 재생성 없음.
- 도구 출력: `C:/Users/SJ/.codex/generated_images/01a23289-413f-7dd3-be9a-15ef15674f00/exec-7b0dc32a-3074-405c-843d-af458b1da717.png`
- 편집 입력: `C:/Users/SJ/.codex/generated_images/01a23289-413f-7dd3-be9a-15ef15674f00/exec-3f9ad0c1-85ba-41dc-a1d9-01701abcb646.png` (같은 장소의 낮 원본)
- 실측 출력: 1672×941. 크롭: (4,2,1664,936). 저장: 1664×936 PNG.
- 육안 확인: 책상·의자 줄, 중앙 통로, 칠판·교탁, 창틀·커튼, 네 형광등과 우측 문 위치를 세 장에서 비교했다. 주요 배치와 시점 유지. 밤은 형광등이 꺼진 푸른 달빛. 달은 밤 하늘에 나타나며 창밖 수목 세부와 미세 질감은 달라질 수 있다.

### 최종 지시문 전문

```text
Use case: lighting-weather. Edit the provided DAYTIME classroom image into NIGHT. This input is the immutable architecture/composition target, not merely a style reference. Preserve exactly the same canvas size and landscape framing, camera, perspective, crop, every desk/chair and leg, blank chalkboard and frame, lectern, all four ceiling fluorescent fixtures, speaker, doors, window/mullion, curtain and wooden plank layout. Do not move, add or remove any object. Change only lighting and color: deep cool blue night, no sunset orange and no daytime sunbeam shapes. Keep ALL existing fluorescent ceiling lamps off. Illuminate the room ONLY with cool blue moonlight through the same windows, soft blue ambient shadows, dark blue sky and subdued tree/building silhouettes outside. No artificial light. No crushing all details to black. The lower central floor stays quiet, readable and dim enough for a visual novel character overlay. Preserve the hand-painted Japanese visual novel anime/cel-shaded-plus-soft-gradients art style, no photorealism or 3D rendering. No people, writing, signs, logos, watermark, glowing windows, excessive specular shine, oversaturation or full-frame bloom. One full-bleed PNG, same resolution, no border, captions or collage.
```

## hallway-day — raw/hallway-day.png

- 시도: 1회. 탈락 이유: 없음. 재생성 없음.
- 도구 출력: `C:/Users/SJ/.codex/generated_images/01a23289-413f-7dd3-be9a-15ef15674f00/exec-fc4a5f7c-e01d-45be-9a7e-c8e159c019b4.png`
- 편집 입력: 없음 — 신규 생성
- 실측 출력: 1672×941. 크롭: (4,2,1664,936). 저장: 1664×936 PNG.
- 육안 확인: 좌측 창틀, 우측 미닫이문·손잡이, 기둥·천장 보, 소방함, 소실점과 바닥 경계를 세 장에서 비교했다. 주요 배치 유지. 밤은 기존 붉은 비상등 두 곳과 끝쪽 희미한 천장등만 켜져 있다.

### 최종 지시문 전문

```text
Use case: stylized-concept.
Asset type: original Japanese visual novel game background, single full-bleed landscape image, exact 16:9, request 3840x2160 or largest supported resolution, minimum 1536x864.
Create an empty contemporary Japanese high school hallway in DAYTIME.
Eye-level wide-angle view down an empty contemporary Japanese high school corridor in clean one-point perspective. A continuous row of windows on the left, classroom sliding doors on the right, a coherent simple floor and straight frames. Include existing small unlabelled emergency fixtures and one far-end ceiling lamp for night lighting, all off during day. Keep the lower central third quiet and uncluttered, broad gently shaded floor where character standing art can overlay.
Style: clearly hand-painted Japanese romance visual novel / anime background, cel shading plus soft painted gradients, subtle brush texture, not photographic or 3D-rendered. Light is the protagonist: natural high-window sunbeams with controlled soft edges, luminous but restrained golden reflections on the wooden floor, warm light and softly cool shadows. Do not blow out windows or floor, retain color and detail.
No people, no writing, no letters, no signs, no posters, no logos, no watermark, no border or contact sheet. Avoid curved architecture, misaligned beams, bent window grids, melted fixtures, duplicated objects, mirror-like gloss, oversaturation, full-frame bloom. This daytime view will be the immutable geometry reference for evening and night variants.
```

## hallway-evening — raw/hallway-evening.png

- 시도: 1회. 탈락 이유: 없음. 재생성 없음.
- 도구 출력: `C:/Users/SJ/.codex/generated_images/01a23289-413f-7dd3-be9a-15ef15674f00/exec-04fafcf4-d7f5-4105-a63d-c243259b68bb.png`
- 편집 입력: `C:/Users/SJ/.codex/generated_images/01a23289-413f-7dd3-be9a-15ef15674f00/exec-fc4a5f7c-e01d-45be-9a7e-c8e159c019b4.png` (같은 장소의 낮 원본)
- 실측 출력: 1672×941. 크롭: (4,2,1664,936). 저장: 1664×936 PNG.
- 육안 확인: 좌측 창틀, 우측 미닫이문·손잡이, 기둥·천장 보, 소방함, 소실점과 바닥 경계를 세 장에서 비교했다. 주요 배치 유지. 밤은 기존 붉은 비상등 두 곳과 끝쪽 희미한 천장등만 켜져 있다.

### 최종 지시문 전문

```text
Use case: lighting-weather. Edit the provided DAYTIME school corridor image into EVENING. This input is the immutable architecture/composition target, not merely a style reference. Preserve exactly the same canvas size and landscape 16:9 framing, camera, perspective, crop, every window/mullion, classroom sliding door, ceiling panel and fixture, emergency fixture, far-end lamp and floor seam. Do not move, add or remove any object. Change only illumination and color: low orange sunset backlight through the same windows, longer window-frame shadows stretching across the floor, warm amber highlights and muted rose-violet shadows; retain readable restrained color without oversaturation. Ceiling lamps and other artificial lights off. Outside foliage and sky change only in lighting and sunset hue. Preserve the original Japanese visual novel anime hand-painted/cel-plus-soft-gradient style, no photographic or 3D-render appearance. Light is the protagonist but no blown-out windows, mirror gloss or full-frame bloom. Empty school corridor, no text, no people, lower central third remains quiet for character overlay. Output one full-bleed PNG at the same resolution, no border, captions or collage.
```

## hallway-night — raw/hallway-night.png

- 시도: 1회. 탈락 이유: 없음. 재생성 없음.
- 도구 출력: `C:/Users/SJ/.codex/generated_images/01a23289-413f-7dd3-be9a-15ef15674f00/exec-6e2d3757-126d-462f-a5e3-3daeb7eb804d.png`
- 편집 입력: `C:/Users/SJ/.codex/generated_images/01a23289-413f-7dd3-be9a-15ef15674f00/exec-fc4a5f7c-e01d-45be-9a7e-c8e159c019b4.png` (같은 장소의 낮 원본)
- 실측 출력: 1672×941. 크롭: (4,2,1664,936). 저장: 1664×936 PNG.
- 육안 확인: 좌측 창틀, 우측 미닫이문·손잡이, 기둥·천장 보, 소방함, 소실점과 바닥 경계를 세 장에서 비교했다. 주요 배치 유지. 밤은 기존 붉은 비상등 두 곳과 끝쪽 희미한 천장등만 켜져 있다.

### 최종 지시문 전문

```text
Use case: lighting-weather. Edit the provided DAYTIME school corridor image into NIGHT. This input is the immutable architecture/composition target, not merely a style reference. Preserve exactly the same canvas size and landscape framing, camera, perspective, crop, every window/mullion, classroom sliding door, ceiling panel and fixture, emergency fixture, far-end lamp and floor seam. Do not move, add or remove any object. Change only lighting and color: deep cool blue night, no sunset orange and no daytime sunbeam shapes. Turn on ONLY the existing small emergency fixtures and one dim far-end lamp. All other ceiling fixtures stay present and off. Dark blue sky through the windows and soft cool ambient shadows keep the corridor dimly readable. Emergency lights have no labels or lettering. No crushing all details to black. The lower central floor stays quiet, readable and dim enough for a visual novel character overlay. Preserve the hand-painted Japanese visual novel anime/cel-shaded-plus-soft-gradients art style, no photorealism or 3D rendering. No people, writing, signs, logos, watermark, glowing windows, excessive specular shine, oversaturation or full-frame bloom. One full-bleed PNG, same resolution, no border, captions or collage.
```

## rooftop-day — raw/rooftop-day.png

- 시도: 1회. 탈락 이유: 없음. 재생성 없음.
- 도구 출력: `C:/Users/SJ/.codex/generated_images/01a23289-413f-7dd3-be9a-15ef15674f00/exec-f0c2f46d-f54a-4233-8441-34d383a52ca7.png`
- 편집 입력: 없음 — 신규 생성
- 실측 출력: 1672×941. 크롭: (4,2,1664,936). 저장: 1664×936 PNG.
- 육안 확인: 펜스 기둥, 물탱크·지지대, 사다리, 출입구 문·창, 바닥 이음선과 도시 외곽을 세 장에서 비교했다. 주요 구조 위치와 하늘 비중 유지. 저녁은 노을·긴 펜스 그림자, 밤은 별·달·작은 도시 불빛. 밤 구름과 하늘 천체는 변화한다.

### 최종 지시문 전문

```text
Use case: stylized-concept.
Asset type: original Japanese visual novel game background, single full-bleed landscape image, exact 16:9, request 3840x2160 or largest supported resolution, minimum 1536x864.
Create an empty contemporary Japanese school rooftop in DAYTIME.
Eye-level wide-angle view of an empty contemporary Japanese school rooftop. Straight wire-mesh safety fence, simple water tank, part of a small rooftop access building, believable coherent architecture. The sky occupies more than half of the image; distant city silhouettes beyond the fence without signage. Keep the lower central third quiet and uncluttered, a broad gently shaded rooftop floor where character standing art can overlay.
Style: clearly hand-painted Japanese romance visual novel / anime background, cel shading plus soft painted gradients, subtle brush texture, not photographic or 3D-rendered. Light is the protagonist: natural high-window sunbeams with controlled soft edges, luminous but restrained golden reflections on the wooden floor, warm light and softly cool shadows. Do not blow out windows or floor, retain color and detail.
No people, no writing, no letters, no signs, no posters, no logos, no watermark, no border or contact sheet. Avoid curved architecture, misaligned beams, bent window grids, melted fixtures, duplicated objects, mirror-like gloss, oversaturation, full-frame bloom. This daytime view will be the immutable geometry reference for evening and night variants.
```

## rooftop-evening — raw/rooftop-evening.png

- 시도: 1회. 탈락 이유: 없음. 재생성 없음.
- 도구 출력: `C:/Users/SJ/.codex/generated_images/01a23289-413f-7dd3-be9a-15ef15674f00/exec-fb38060c-a82a-45ee-9f56-5f0d4dd4e59d.png`
- 편집 입력: `C:/Users/SJ/.codex/generated_images/01a23289-413f-7dd3-be9a-15ef15674f00/exec-f0c2f46d-f54a-4233-8441-34d383a52ca7.png` (같은 장소의 낮 원본)
- 실측 출력: 1672×941. 크롭: (4,2,1664,936). 저장: 1664×936 PNG.
- 육안 확인: 펜스 기둥, 물탱크·지지대, 사다리, 출입구 문·창, 바닥 이음선과 도시 외곽을 세 장에서 비교했다. 주요 구조 위치와 하늘 비중 유지. 저녁은 노을·긴 펜스 그림자, 밤은 별·달·작은 도시 불빛. 밤 구름과 하늘 천체는 변화한다.

### 최종 지시문 전문

```text
Use case: lighting-weather. Edit the provided DAYTIME school rooftop image into EVENING. This input is the immutable architecture/composition target, not merely a style reference. Preserve exactly the same canvas size and landscape 16:9 framing, camera, perspective, crop, every fence post and mesh grid, water tank and supports, rooftop access building and door, rooftop floor seam and distant building silhouette. Do not move, add or remove any object. Change only illumination and color: low orange sunset backlight under a broad sunset sky, longer fence and building shadows stretching across the rooftop, warm amber highlights and muted rose-violet shadows; retain readable restrained color without oversaturation. Existing lamps off. Outside foliage and sky change only in lighting and sunset hue. Preserve the original Japanese visual novel anime hand-painted/cel-plus-soft-gradient style, no photographic or 3D-render appearance. Light is the protagonist but no blown-out windows, mirror gloss or full-frame bloom. Empty school rooftop, no text, no people, lower central third remains quiet for character overlay. Output one full-bleed PNG at the same resolution, no border, captions or collage.
```

## rooftop-night — raw/rooftop-night.png

- 시도: 1회. 탈락 이유: 없음. 재생성 없음.
- 도구 출력: `C:/Users/SJ/.codex/generated_images/01a23289-413f-7dd3-be9a-15ef15674f00/exec-ff091806-7c34-44a2-9c78-cccc9bf7e05f.png`
- 편집 입력: `C:/Users/SJ/.codex/generated_images/01a23289-413f-7dd3-be9a-15ef15674f00/exec-f0c2f46d-f54a-4233-8441-34d383a52ca7.png` (같은 장소의 낮 원본)
- 실측 출력: 1672×941. 크롭: (4,2,1664,936). 저장: 1664×936 PNG.
- 육안 확인: 펜스 기둥, 물탱크·지지대, 사다리, 출입구 문·창, 바닥 이음선과 도시 외곽을 세 장에서 비교했다. 주요 구조 위치와 하늘 비중 유지. 저녁은 노을·긴 펜스 그림자, 밤은 별·달·작은 도시 불빛. 밤 구름과 하늘 천체는 변화한다.

### 최종 지시문 전문

```text
Use case: lighting-weather. Edit the provided DAYTIME school rooftop image into NIGHT. This input is the immutable architecture/composition target, not merely a style reference. Preserve exactly the same canvas size and landscape framing, camera, perspective, crop, every fence post and mesh grid, water tank and supports, rooftop access building and door, rooftop floor seam and distant building silhouette. Do not move, add or remove any object. Change only lighting and color: deep cool blue night, no sunset orange and no daytime sunbeam shapes. All rooftop fixtures remain off. Cool blue moonlight softly illuminates the same roof and fence; a starry deep blue sky and small distant city lights with NO letters or signs. Preserve all existing buildings and skyline geometry. No crushing all details to black. The lower central floor stays quiet, readable and dim enough for a visual novel character overlay. Preserve the hand-painted Japanese visual novel anime/cel-shaded-plus-soft-gradients art style, no photorealism or 3D rendering. No people, writing, signs, logos, watermark, glowing windows, excessive specular shine, oversaturation or full-frame bloom. One full-bleed PNG, same resolution, no border, captions or collage.
```

## living-day — raw/living-day.png

- 시도: 1회. 탈락 이유: 없음. 재생성 없음.
- 도구 출력: `C:/Users/SJ/.codex/generated_images/01a23289-413f-7dd3-be9a-15ef15674f00/exec-030dec76-e9cd-49e9-a2f1-0f8f269691ea.png`
- 편집 입력: 없음 — 신규 생성
- 실측 출력: 1672×941. 크롭: (4,2,1664,936). 저장: 1664×936 PNG.
- 육안 확인: 소파·쿠션, 낮은 탁자와 화분, TV·TV장, 천장등·스탠드, 베란다 창틀·커튼과 출입문 위치를 세 장에서 비교했다. 주요 배치 유지. 밤은 기존 천장등과 스탠드가 따뜻하게 켜지고 TV는 꺼져 있다.

### 최종 지시문 전문

```text
Use case: stylized-concept.
Asset type: original Japanese visual novel game background, single full-bleed landscape image, exact 16:9, request 3840x2160 or largest supported resolution, minimum 1536x864.
Create an empty contemporary Japanese apartment living room in DAYTIME.
Eye-level wide-angle view of an empty contemporary Japanese apartment living room. A sofa, a low table positioned away from the central foreground, a switched-off television, large balcony windows and curtains, an existing floor lamp and ceiling light both off during daytime. Coherent straight perspective and intact simple furniture. Keep the lower central third quiet and uncluttered, broad gently shaded floor where character standing art can overlay.
Style: clearly hand-painted Japanese romance visual novel / anime background, cel shading plus soft painted gradients, subtle brush texture, not photographic or 3D-rendered. Light is the protagonist: natural high-window sunbeams with controlled soft edges, luminous but restrained golden reflections on the wooden floor, warm light and softly cool shadows. Do not blow out windows or floor, retain color and detail.
No people, no writing, no letters, no signs, no posters, no logos, no watermark, no border or contact sheet. Avoid curved architecture, misaligned beams, bent window grids, melted fixtures, duplicated objects, mirror-like gloss, oversaturation, full-frame bloom. This daytime view will be the immutable geometry reference for evening and night variants.
```

## living-evening — raw/living-evening.png

- 시도: 1회. 탈락 이유: 없음. 재생성 없음.
- 도구 출력: `C:/Users/SJ/.codex/generated_images/01a23289-413f-7dd3-be9a-15ef15674f00/exec-bdcaccc0-bba2-411d-917c-4c64299b93df.png`
- 편집 입력: `C:/Users/SJ/.codex/generated_images/01a23289-413f-7dd3-be9a-15ef15674f00/exec-030dec76-e9cd-49e9-a2f1-0f8f269691ea.png` (같은 장소의 낮 원본)
- 실측 출력: 1672×941. 크롭: (4,2,1664,936). 저장: 1664×936 PNG.
- 육안 확인: 소파·쿠션, 낮은 탁자와 화분, TV·TV장, 천장등·스탠드, 베란다 창틀·커튼과 출입문 위치를 세 장에서 비교했다. 주요 배치 유지. 밤은 기존 천장등과 스탠드가 따뜻하게 켜지고 TV는 꺼져 있다.

### 최종 지시문 전문

```text
Use case: lighting-weather. Edit the provided DAYTIME apartment living room image into EVENING. This input is the immutable architecture/composition target, not merely a style reference. Preserve exactly the same canvas size and landscape 16:9 framing, camera, perspective, crop, the sofa, low table, switched-off TV, floor lamp and ceiling fixture, balcony window/mullion, curtain, furniture and floor layout. Do not move, add or remove any object. Change only illumination and color: low orange sunset backlight through the same windows, longer window-frame shadows stretching across the floor, warm amber highlights and muted rose-violet shadows; retain readable restrained color without oversaturation. Ceiling lamps and other artificial lights off. Outside foliage and sky change only in lighting and sunset hue. Preserve the original Japanese visual novel anime hand-painted/cel-plus-soft-gradient style, no photographic or 3D-render appearance. Light is the protagonist but no blown-out windows, mirror gloss or full-frame bloom. Empty apartment living room, no text, no people, lower central third remains quiet for character overlay. Output one full-bleed PNG at the same resolution, no border, captions or collage.
```

## living-night — raw/living-night.png

- 시도: 1회. 탈락 이유: 없음. 재생성 없음.
- 도구 출력: `C:/Users/SJ/.codex/generated_images/01a23289-413f-7dd3-be9a-15ef15674f00/exec-a4b205c2-2550-467f-b79f-b05078c4e2f8.png`
- 편집 입력: `C:/Users/SJ/.codex/generated_images/01a23289-413f-7dd3-be9a-15ef15674f00/exec-030dec76-e9cd-49e9-a2f1-0f8f269691ea.png` (같은 장소의 낮 원본)
- 실측 출력: 1672×941. 크롭: (4,2,1664,936). 저장: 1664×936 PNG.
- 육안 확인: 소파·쿠션, 낮은 탁자와 화분, TV·TV장, 천장등·스탠드, 베란다 창틀·커튼과 출입문 위치를 세 장에서 비교했다. 주요 배치 유지. 밤은 기존 천장등과 스탠드가 따뜻하게 켜지고 TV는 꺼져 있다.

### 최종 지시문 전문

```text
Use case: lighting-weather. Edit the provided DAYTIME apartment living room image into NIGHT. This input is the immutable architecture/composition target, not merely a style reference. Preserve exactly the same canvas size and landscape framing, camera, perspective, crop, the sofa, low table, switched-off TV, floor lamp and ceiling fixture, balcony window/mullion, curtain, furniture and floor layout. Do not move, add or remove any object. Change only lighting and color: deep cool blue night, no sunset orange and no daytime sunbeam shapes. Turn on the existing floor lamp and ceiling light with restrained warm light, small soft pools and gentle floor reflections. Outside the same balcony windows is dark blue night. Keep the TV off and the room readable with warm interior light against cool ambient shadows. No crushing all details to black. The lower central floor stays quiet, readable and dim enough for a visual novel character overlay. Preserve the hand-painted Japanese visual novel anime/cel-shaded-plus-soft-gradients art style, no photorealism or 3D rendering. No people, writing, signs, logos, watermark, glowing windows, excessive specular shine, oversaturation or full-frame bloom. One full-bleed PNG, same resolution, no border, captions or collage.
```

## bedroom-day — raw/bedroom-day.png

- 시도: 1회. 탈락 이유: 없음. 재생성 없음.
- 도구 출력: `C:/Users/SJ/.codex/generated_images/01a23289-413f-7dd3-be9a-15ef15674f00/exec-3749e98d-5b33-4452-a9d2-5ffaa3ad73b2.png`
- 편집 입력: 없음 — 신규 생성
- 실측 출력: 1672×941. 크롭: (4,2,1664,936). 저장: 1664×936 PNG.
- 육안 확인: 침대·침구 외곽, 책상·의자·스탠드, 책장·책, 창틀·커튼, 협탁·화분·에어컨 위치를 세 장에서 비교했다. 주요 배치 유지. 밤은 책상 스탠드 하나와 푸른 달빛. 책등은 제목 없이 단순하게 보인다.

### 최종 지시문 전문

```text
Use case: stylized-concept.
Asset type: original Japanese visual novel game background, single full-bleed landscape image, exact 16:9, request 3840x2160 or largest supported resolution, minimum 1536x864.
Create an empty contemporary Japanese student bedroom in DAYTIME.
Eye-level wide-angle view of an empty contemporary Japanese university student's modest studio bedroom. Bed to one side, desk with an existing switched-off desk lamp, bookcase with plain unlettered book spines, window and curtains. Coherent straight perspective, intact simple furniture. Keep the lower central third quiet and uncluttered, clear gently shaded floor where character standing art can overlay.
Style: clearly hand-painted Japanese romance visual novel / anime background, cel shading plus soft painted gradients, subtle brush texture, not photographic or 3D-rendered. Light is the protagonist: natural high-window sunbeams with controlled soft edges, luminous but restrained golden reflections on the wooden floor, warm light and softly cool shadows. Do not blow out windows or floor, retain color and detail.
No people, no writing, no letters, no signs, no posters, no logos, no watermark, no border or contact sheet. Avoid curved architecture, misaligned beams, bent window grids, melted fixtures, duplicated objects, mirror-like gloss, oversaturation, full-frame bloom. This daytime view will be the immutable geometry reference for evening and night variants.
```

## bedroom-evening — raw/bedroom-evening.png

- 시도: 1회. 탈락 이유: 없음. 재생성 없음.
- 도구 출력: `C:/Users/SJ/.codex/generated_images/01a23289-413f-7dd3-be9a-15ef15674f00/exec-76aa08be-229e-402c-a573-b3fae9cdf758.png`
- 편집 입력: `C:/Users/SJ/.codex/generated_images/01a23289-413f-7dd3-be9a-15ef15674f00/exec-3749e98d-5b33-4452-a9d2-5ffaa3ad73b2.png` (같은 장소의 낮 원본)
- 실측 출력: 1672×941. 크롭: (4,2,1664,936). 저장: 1664×936 PNG.
- 육안 확인: 침대·침구 외곽, 책상·의자·스탠드, 책장·책, 창틀·커튼, 협탁·화분·에어컨 위치를 세 장에서 비교했다. 주요 배치 유지. 밤은 책상 스탠드 하나와 푸른 달빛. 책등은 제목 없이 단순하게 보인다.

### 최종 지시문 전문

```text
Use case: lighting-weather. Edit the provided DAYTIME student bedroom image into EVENING. This input is the immutable architecture/composition target, not merely a style reference. Preserve exactly the same canvas size and landscape 16:9 framing, camera, perspective, crop, the bed and bedding, desk and desk lamp, bookcase and every book, window/mullion, curtain and floor layout. Do not move, add or remove any object. Change only illumination and color: low orange sunset backlight through the same windows, longer window-frame shadows stretching across the floor, warm amber highlights and muted rose-violet shadows; retain readable restrained color without oversaturation. Ceiling lamps and other artificial lights off. Outside foliage and sky change only in lighting and sunset hue. Preserve the original Japanese visual novel anime hand-painted/cel-plus-soft-gradient style, no photographic or 3D-render appearance. Light is the protagonist but no blown-out windows, mirror gloss or full-frame bloom. Empty student bedroom, no text, no people, lower central third remains quiet for character overlay. Output one full-bleed PNG at the same resolution, no border, captions or collage.
```

## bedroom-night — raw/bedroom-night.png

- 시도: 1회. 탈락 이유: 없음. 재생성 없음.
- 도구 출력: `C:/Users/SJ/.codex/generated_images/01a23289-413f-7dd3-be9a-15ef15674f00/exec-4dc1f193-adb8-4152-a7a0-35f9915502d2.png`
- 편집 입력: `C:/Users/SJ/.codex/generated_images/01a23289-413f-7dd3-be9a-15ef15674f00/exec-3749e98d-5b33-4452-a9d2-5ffaa3ad73b2.png` (같은 장소의 낮 원본)
- 실측 출력: 1672×941. 크롭: (4,2,1664,936). 저장: 1664×936 PNG.
- 육안 확인: 침대·침구 외곽, 책상·의자·스탠드, 책장·책, 창틀·커튼, 협탁·화분·에어컨 위치를 세 장에서 비교했다. 주요 배치 유지. 밤은 책상 스탠드 하나와 푸른 달빛. 책등은 제목 없이 단순하게 보인다.

### 최종 지시문 전문

```text
Use case: lighting-weather. Edit the provided DAYTIME student bedroom image into NIGHT. This input is the immutable architecture/composition target, not merely a style reference. Preserve exactly the same canvas size and landscape framing, camera, perspective, crop, the bed and bedding, desk and desk lamp, bookcase and every book, window/mullion, curtain and floor layout. Do not move, add or remove any object. Change only lighting and color: deep cool blue night, no sunset orange and no daytime sunbeam shapes. Turn on ONLY the existing desk lamp with a small restrained warm pool of light, combined with cool blue moonlight through the same window. All other fixtures stay off; dark blue sky outside. Keep quiet cool ambient shadows and the bed/floor readable. No crushing all details to black. The lower central floor stays quiet, readable and dim enough for a visual novel character overlay. Preserve the hand-painted Japanese visual novel anime/cel-shaded-plus-soft-gradients art style, no photorealism or 3D rendering. No people, writing, signs, logos, watermark, glowing windows, excessive specular shine, oversaturation or full-frame bloom. One full-bleed PNG, same resolution, no border, captions or collage.
```

