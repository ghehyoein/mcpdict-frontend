"""Rebuild the dictionary's static voice resources with Python 3.11 and git."""
import gzip
import subprocess
import sys
import tempfile
from pathlib import Path

IOS = "b2b646dd5e5cf0783a3782d9728221d4d582e93b"
VOICE = "29b5c32a1f7d2d3a764857615482c688d5f715b6"
OUTPUT = Path(__file__).resolve().parents[1] / "public/ipa" / VOICE[:7]


def checkout(folder, name, revision):
    def git(*args):
        subprocess.run(["git", "-C", folder, *args], check=True)
    folder.mkdir()
    git("init", "-q")
    git("fetch", "-q", "--depth=1", "--filter=blob:none",
        f"https://github.com/ghehyoein/{name}.git", revision)
    git("checkout", "-q", "FETCH_HEAD", "--", "tools" if name == "MCPDict-iOS" else ".")


def package(ios, voice):
    sys.path.insert(0, str(voice / "dev"))
    import build_html
    # Same adapter and modules as MCPDict-iOS/tools/build_ipa_voice.py.
    build_html.MODULES += ("mcpdict", "sinoxenic", "jyutping")
    assets = build_html.resources()  # Checks runtime, model and notice hashes.
    OUTPUT.mkdir(parents=True, exist_ok=True)
    notices = (f"Sources: https://github.com/ghehyoein/mcpdict-ipa-tts/tree/{VOICE}\n"
               f"iOS adapter: https://github.com/ghehyoein/MCPDict-iOS/tree/{IOS}/tools\n"
               "Adapted Python sources are provided in engine.zip.\n\n")
    (OUTPUT / "LICENSE.txt").write_bytes(notices.encode() + assets.pop("licenses"))
    (OUTPUT / "engine.zip").write_bytes(assets.pop("source"))
    for name in ("ipa_oral.py", "ipa_request.py.in"):
        (OUTPUT / (name + ".txt")).write_bytes((ios / "tools" / name).read_bytes())
    for name, data in assets.items():
        if name.endswith(".js"):
            (OUTPUT / name).write_bytes(data)
        else:
            (OUTPUT / (name + ".bin")).write_bytes(gzip.compress(data, compresslevel=6, mtime=0))


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as temp:
        ios, voice = Path(temp) / "ios", Path(temp) / "voice"
        checkout(ios, "MCPDict-iOS", IOS)
        checkout(voice, "mcpdict-ipa-tts", VOICE)
        package(ios, voice)
