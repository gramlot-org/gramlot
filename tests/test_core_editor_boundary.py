"""The Studio application is independent of the core package."""
import subprocess
import sys


def test_import_does_not_load_studio_or_server():
    subprocess.run([sys.executable, "-c", """
import sys
import gramlot
assert 'gramlot.server' not in sys.modules
assert 'studio_server' not in sys.modules
for name in ('VisualEditor', 'SourceImport'):
    assert not hasattr(gramlot, name)
    assert name not in gramlot.__all__
"""], check=True)
