#!/bin/bash
# run one bench command in its own network namespace (own 127.0.0.1:8787, no outside network), so benches can run side by side
exec unshare -n python3 -c '
import fcntl, socket, struct, os, sys
s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM); r = struct.pack("16sH14x", b"lo", 0x49)   # IFF_UP | LOOPBACK | RUNNING
fcntl.ioctl(s, 0x8914, r); s.close(); os.execvp(sys.argv[1], sys.argv[1:])' "$@"
