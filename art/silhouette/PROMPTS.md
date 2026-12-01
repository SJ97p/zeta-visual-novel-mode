# 기본 캐릭터 실루엣 생성 기록

## 생성 조건

- 내장 image_gen 사용, transparent_background=true.
- 참고 이미지 없이 글 설명만 사용. 총 시도 1회, 1차 선택, 탈락 없음.
- 결과: `raw/silhouette.png`, 1086×1448 PNG(세로 3:4).

## 최종 지시문 전문

```text
Use case: stylized-concept
Asset type: transparent PNG default character silhouette for an anime visual novel.
Create exactly one androgynous anime visual-novel standing character, strictly front-facing, calm neutral standing pose, both arms naturally lowered, two anatomically plausible hands. Hair length between below ears and shoulders, natural anime hair contour with distinct strands. Shirt with a lightweight jacket, trousers, no pronounced gender traits. Recognizable natural human proportions, not a geometric icon.
Composition: portrait canvas with exact 3:4 width-to-height ratio, ideally 1536x2048 or larger (minimum 900x1200). Character horizontally centered. Top of hair at about 5% of canvas height. Frame from head to mid-thigh, with thighs cropped by the bottom image boundary.
Rendering: one opaque near-black very dark navy silhouette throughout the whole body, including the face, shirt, jacket, hands and trousers. No visible facial features, eyes, skin, interior garment lines, folds, seams, shading or patterns. Hair tips, jacket edges and hands should be recognizable through the external outline only. A very thin subtle blue rim light is permitted ONLY on the outermost silhouette contour. Uniform flat dark interior, no illuminated interior details.
Background: genuinely fully transparent alpha outside the silhouette, including transparent gaps between arms and torso. No background color, no checkerboard pattern baked into pixels, no floor, no cast shadow, no halo, no border, no lettering, no watermark. Deliver a clean transparent PNG.
No reference image is provided: follow this written specification only.
```

## 시도와 검사 기록

- 1차 육안 검사: 정면 인물 1명, 중성적인 머리·체형, 내린 양팔과 양손, 머리부터 허벅지까지의 구도. 짙은 남색 내부와 얇은 푸른 외곽선. 얼굴·옷 내부 묘사, 배경·글자 없음. 뚜렷한 팔·손 개수 이상이나 녹아내린 윤곽은 보이지 않음. 손가락의 세부 모양을 포함한 최종 시각적 판단은 사용자에게 남김.
- System.Drawing.Bitmap 파일 검사: 1086×1448, 비율 0.75, Format32bppArgb. 좌상·우상·좌하·우하 모서리 알파 모두 0. 중앙 알파 254.
- 생성 원본을 그대로 복사함. 배경 제거·크기 변경 등 후처리 없음.
- 사용자·Claude 확인 필요: 모양 수용 및 제타 화면 적용. public 배치와 코드 연결은 이번 범위 밖.

