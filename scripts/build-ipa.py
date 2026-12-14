"""Build or atomically update a website's IPA directory from mcpdict-ipa-tts."""
import argparse
import gzip
import hashlib
import io
import json
import os
from pathlib import Path
import re
import shutil
import time
import subprocess
import sys
import tempfile
import zipfile

ORIGIN = "https://github.com/ghehyoein/mcpdict-ipa-tts.git"
HERE = Path(__file__).resolve().parent
DEFAULT = HERE.parent / "public/ipa"
# The old mirror remains useful on slow routes for unchanged runtime/model bytes.
MIRRORED = {
    "ipa2tract_lite.onnx.bin": "b17609c60934df3872dacf37a4122b8f8f7da0311858d43d1690ef72fb547207",
    "numpy-2.0.2-cp312-cp312-pyodide_2024_0_wasm32.whl.bin": "967509805c92151b77665f44f09fce35e66e859dd1cdf3ef8d1e11cb069b7b58",
    "ort-wasm-simd-threaded.wasm.bin": "d2ea23e8af7a5bd304137beeea82f8affd741d5e0ca9dbda60e2e5ba77ed9393",
    "pyodide.asm.js": "6b4c90de5b7172873f04f21884d0e9d2274e305fe32116558fe3e4fbe3618d51",
    "pyodide.asm.wasm.bin": "007877923a6b8a1417a6621ee978afdb3c67f6354c95396d4be2cd61a235633b",
    "python_stdlib.zip.bin": "5341b3529ad940b0a81ce3f7279eb5bc977775c4f6cf03ce3615d00e5a88f1f1",
    "tract2vox_lite.onnx.bin": "40b7c57ce0f8ac1f6f9fe9b22a2cd61c88a3ca9c3cec6bbaae65d427bd616701",
}


def sha(data):
    return hashlib.sha256(data).hexdigest()


def package(root, revision, template):
    sys.path.insert(0, str(root / "dev"))
    import build_html
    assets = build_html.resources(dictionary=True)
    notices = f"Source: https://github.com/ghehyoein/mcpdict-ipa-tts/tree/{revision}\n\n"
    license_text = notices.encode() + assets.pop("licenses")
    files = {"engine.zip": assets.pop("source")}
    with zipfile.ZipFile(io.BytesIO(files["engine.zip"])) as archive:
        if "dictionary_voice.py" not in archive.namelist():
            raise ValueError("Missing dictionary adapter")
        for path in archive.namelist():
            if path.endswith(".py"):
                compile(archive.read(path), path, "exec")
    for name, data in assets.items():
        if name.endswith(".js"):
            files[name] = data
        else:
            files[name + ".bin"] = gzip.compress(data, compresslevel=6, mtime=0)
    checksums = {name: sha(data) for name, data in files.items()}
    mirrored = [name for name, digest in MIRRORED.items() if checksums.get(name) == digest]
    sizes = {name: len(data) for name, data in files.items() if len(data) >= 512 * 1024}
    for marker, value in [("__CHECKSUMS__", checksums), ("__SIZES__", sizes), ("__MIRRORED__", mirrored)]:
        if template.count(marker) != 1:
            raise ValueError("Check worker template " + marker)
        template = template.replace(marker, json.dumps(value))
    files["worker.js"] = template.encode()
    files["LICENSE.txt"] = license_text
    return files


def publish(output):
    ref = os.environ.get("IPA_TTS_REVISION")
    if ref is None:
        ref = subprocess.check_output(["git", "ls-remote", "--exit-code", ORIGIN, "refs/heads/main"],
                                      text=True).split()[0]
    if not re.fullmatch("[0-9a-f]{40}", ref):
        raise ValueError("IPA_TTS_REVISION must be a full commit SHA")
    template = (HERE / "ipa-worker.js.in").read_text("utf-8")
    version = ref + "-" + sha(template.encode() + Path(__file__).read_text("utf-8").encode())[:12]
    print("mcpdict-ipa-tts:", ref, flush=True)
    output.mkdir(parents=True, exist_ok=True)
    current = output / "current.json"
    release = output / version
    if not release.exists():
        with tempfile.TemporaryDirectory() as root:
            def git(*args):
                subprocess.run(["git", "-c", "core.autocrlf=false", "-C", root, *args], check=True)
            git("init", "-q")
            git("fetch", "-q", "--depth=1", ORIGIN, ref)
            git("checkout", "-q", "--detach", ref)
            files = package(Path(root), ref, template)
        with tempfile.TemporaryDirectory(dir=output) as temp:
            stage = Path(temp) / version
            stage.mkdir()
            for name, data in files.items():
                (stage / name).write_bytes(data)
            (stage / "sha256.json").write_text(json.dumps({k: sha(v) for k, v in files.items()}))
            stage.chmod(0o755)
            for path in stage.iterdir():
                path.chmod(0o644)
            stage.rename(release)
    hashes = json.loads((release / "sha256.json").read_text())
    for name, digest in hashes.items():
        if sha((release / name).read_bytes()) != digest:
            raise ValueError("Invalid IPA file: " + name)
    manifest = json.dumps({"version": version, "revision": ref}) + "\n"
    if not current.exists() or current.read_text() != manifest:
        with tempfile.TemporaryDirectory(dir=output) as temp:
            pointer = Path(temp) / "current.json"
            pointer.write_text(manifest)
            pointer.chmod(0o644)
            pointer.replace(current)
        print("Activated", version)
    # Never remove arbitrary directories or legacy assets. Leave the previous
    # release on servers for rollback, plus a grace period for open clients.
    old = sorted((p for p in output.iterdir()
                  if p != release and re.fullmatch(r"[0-9a-f]{40}-[0-9a-f]{12}", p.name)
                  and not p.is_symlink() and (p / "sha256.json").is_file()),
                 key=lambda p: p.stat().st_mtime, reverse=True)
    for path in old:
        if output == DEFAULT or (path != old[0] and time.time() - path.stat().st_mtime > 86400):
            shutil.rmtree(path)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=DEFAULT, help="Static IPA directory")
    publish(parser.parse_args().output)
