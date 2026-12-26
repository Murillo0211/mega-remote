#!/bin/bash
# Mega 5.0 build: 4.0.19 (live) -> 5.0, one piece at a time. Each piece is its own script and has its own test (tests/).
#   ./build.sh <out dir> [version] [kbuild]      pieces: look (p500) · bundle (p501) · trades (p502, when approved) · release (p509) · squeeze (s5)
#   PIECES="look bundle" ./build.sh out          build only some pieces, to test one on its own
set -euo pipefail
H=$(cd "$(dirname "$0")" && pwd); S=$H/src; OUT=${1:?out dir}; VER=${2:-5.0.0}; KB=${3:-$(date +%s)}
PIECES=${PIECES:-"look bundle trades fixes gifts copies raid pins guides breed drafts daily live bar gm keep spiky candy refill day2 bag gift3 borrow fit opens narrow tower g633 lines ugfloor raidko wbseal wbcaught nospiky release squeeze"}
mkdir -p "$OUT/helper"; B=$H/base
cp "$B/helper-4.0.19.html" "$OUT/helper/index.html"; cp "$B/mega-4.0.19.user.js" "$OUT/mega-alakazam.user.js"
cp "$B/manifest.webmanifest" "$B/sw.js" "$OUT/helper/"; cp "$H/helper/icon-192.png" "$H/helper/icon-512.png" "$OUT/helper/"
M=$OUT/mega-alakazam.user.js; X=$OUT/helper/index.html
for p in $PIECES; do case $p in
  look)    python3 "$S/p500.py" "$M" "$M.tmp" "$X" "$X.tmp" >/dev/null && mv "$M.tmp" "$M" && mv "$X.tmp" "$X" && echo "look ok" ;;
  bundle)  python3 "$S/p501.py" "$M" "$X" ;;
  trades)  python3 "$S/p502.py" "$M" "$X" ;;
  fixes)   python3 "$S/p503.py" "$M" ;;
  gifts)   python3 "$S/p505.py" "$M" ;;
  copies)  python3 "$S/p506c.py" "$M" ;;
  raid)    python3 "$S/p507.py" "$M" ;;
  pins)    python3 "$S/p506.py" "$M" "$X" ;;
  guides)  python3 "$S/p508.py" "$M" "$X" ;;
  breed)   python3 "$S/p510.py" "$M" "$X" ;;
  drafts)  python3 "$S/p511.py" "$M" && python3 "$S/p512.py" "$X" ;;
  daily)   python3 "$S/p513.py" "$M" "$X" ;;
  live)    python3 "$S/p514.py" "$M" "$X" ;;
  bar)     python3 "$S/p515.py" "$M" "$X" ;;
  gm)      python3 "$S/p516.py" "$M" "$X" ;;
  keep)    python3 "$S/p517.py" "$M" ;;
  spiky)   python3 "$S/p518.py" "$M" "$X" ;;
  candy)   python3 "$S/p519.py" "$M" "$X" ;;
  refill)  python3 "$S/p520.py" "$M" ;;
  day2)    python3 "$S/p521.py" "$M" ;;
  bag)     python3 "$S/p522.py" "$M" "$X" ;;
  gift3)   python3 "$S/p523.py" "$M" ;;
  borrow)  python3 "$S/p524.py" "$M" ;;
  fit)     python3 "$S/p525.py" "$M" "$X" ;;
  opens)   python3 "$S/p526.py" "$M" ;;
  narrow)  python3 "$S/p527.py" "$M" "$X" ;;
  tower)   python3 "$S/p528.py" "$M" ;;
  g633)    python3 "$S/p529.py" "$M" ;;
  lines)   python3 "$S/p530.py" "$M" "$X" ;;
  ugfloor) python3 "$S/p531.py" "$M" ;;
  raidko)  python3 "$S/p532.py" "$M" ;;
  wbseal)  python3 "$S/p533.py" "$M" ;;
  wbcaught) python3 "$S/p534.py" "$M" ;;
  nospiky) python3 "$S/p535.py" "$M" ;;
  release) python3 "$S/p509.py" "$M" "$OUT/helper" "$VER" "$KB" ;;
  squeeze) node "$S/s5.js" "$M" ;;
esac; done
node --check "$M" && echo "syntax ok"
md5sum "$M" "$X" | sed "s#$OUT/##"; wc -c "$M" | sed "s#$OUT/##"
