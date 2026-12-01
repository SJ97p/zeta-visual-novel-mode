"""공용 배경 원본(art/backgrounds/raw/*.png)을 익스텐션용 WebP(public/backgrounds/, 1920x1080)로 변환한다.

실행(프로젝트 루트): uv run --no-project --python 3.12 --with pillow tools/convert_backgrounds.py [이름...]
이름을 주면 그 파일만(예: gym-day), 없으면 raw 폴더 전부를 변환한다.
"""

import sys
from pathlib import Path

from PIL import Image

RAW = Path("art/backgrounds/raw")
OUT = Path("public/backgrounds")
SIZE = (1920, 1080)
QUALITY = 82


def convert(src: Path) -> None:
    dst = OUT / f"{src.stem}.webp"
    with Image.open(src) as img:
        img = img.convert("RGB")
        if abs(img.width / img.height - 16 / 9) > 0.01:
            raise SystemExit(f"{src.name}: 16:9가 아님 ({img.width}x{img.height})")
        img.resize(SIZE, Image.Resampling.LANCZOS).save(dst, "WEBP", quality=QUALITY, method=6)
    print(f"{src.name} -> {dst} ({dst.stat().st_size // 1024} KB)")


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    names = sys.argv[1:]
    sources = [RAW / f"{n}.png" for n in names] if names else sorted(RAW.glob("*.png"))
    for src in sources:
        convert(src)


if __name__ == "__main__":
    main()
