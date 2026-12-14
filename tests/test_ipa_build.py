import importlib.util
import json
import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

spec = importlib.util.spec_from_file_location("build_ipa", Path(__file__).resolve().parents[1] / "scripts/build-ipa.py")
build = importlib.util.module_from_spec(spec)
spec.loader.exec_module(build)


class PublishTest(unittest.TestCase):
    def test_release_switch_and_rollback(self):
        with tempfile.TemporaryDirectory() as temp, patch.object(build.subprocess, "run"), \
                patch.object(build, "package", return_value={"worker.js": b"stub"}) as package, \
                patch.dict(os.environ, IPA_TTS_REVISION="a" * 40):
            output = Path(temp)
            pointer = output / "current.json"
            build.publish(output)
            initial = pointer.read_bytes()
            build.publish(output)
            self.assertEqual(package.call_count, 1)
            os.environ["IPA_TTS_REVISION"] = "b" * 40
            package.side_effect = ValueError("bad asset")
            with self.assertRaises(ValueError):
                build.publish(output)
            self.assertEqual(pointer.read_bytes(), initial)
            package.side_effect = None
            build.publish(output)
            self.assertEqual(json.loads(pointer.read_bytes())["revision"], "b" * 40)
            os.environ["IPA_TTS_REVISION"] = "a" * 40
            build.publish(output)
            self.assertEqual(pointer.read_bytes(), initial)
            self.assertEqual(package.call_count, 3)

if __name__ == "__main__":
    unittest.main()
