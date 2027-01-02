#!/usr/bin/env bash
# Exercise the exact distributions to be promoted by publish.yml.
set -euo pipefail
export REPO="$PWD"

# Build the Python distributions and the npm package once
python -m pip install build
python -m build --outdir dist
npm pack ./js --pack-destination dist --ignore-scripts
test "$(ls dist/*.whl | wc -l)" -eq 1
test "$(ls dist/*.tar.gz | wc -l)" -eq 1
test "$(ls dist/*.tgz | wc -l)" -eq 1
(cd dist && sha256sum -- *) | tee "$RECORDS/SHA256SUMS"

# Check that the packaged runtime is the fresh build (C07)
fresh=$(sha256sum js/dist/gramlot.js | cut -d' ' -f1)
wheel=$(unzip -p dist/*.whl gramlot/resources/gramlot.js | sha256sum | cut -d' ' -f1)
npm=$(tar -xzOf dist/*.tgz package/dist/gramlot.js | sha256sum | cut -d' ' -f1)
test "$fresh" = "$wheel"
test "$fresh" = "$npm"
unzip -l dist/*.whl gramlot/py.typed >/dev/null
for name in catalog.js catalog.css v1/inputs/horizontalSlider.json v1/inputs/horizontalSlider.js; do
  unzip -p dist/*.whl "gramlot/resources/authoring/$name" | cmp - "js/dist/authoring/$name"
  tar -xzOf dist/*.tgz "package/dist/authoring/$name" | cmp - "js/dist/authoring/$name"
done
for name in themes/gramlot-base/theme.css assets/branding/svg/gramlot-logo-primary.svg; do
  unzip -l dist/*.whl "gramlot/resources/$name" >/dev/null
  tar -tzf dist/*.tgz "package/$name" >/dev/null
done

# Install the wheel outside the checkout
cd "$QUAL"
python -m venv venv
wheel=$(ls "$REPO"/dist/*.whl)
venv/bin/python -m pip install "gramlot[test] @ file://$wheel"
venv/bin/python -m pip check
venv/bin/python -m pip freeze | tee "$RECORDS/python-packages"
venv/bin/python -I - <<'PYTHON'
import os, sys
from importlib.metadata import entry_points, version
from pathlib import Path
import gramlot
import gramlot.server
assert version('gramlot') == os.environ['EXPECTED_VERSION']
assert Path(gramlot.__file__).resolve().is_relative_to(Path(sys.prefix).resolve()), gramlot.__file__
(command,) = entry_points(group='console_scripts', name='gramlot-builder')
assert callable(command.load())
PYTHON

# Install the npm package outside the checkout
cd "$QUAL"
npm init -y >/dev/null
npm install --ignore-scripts --no-audit --no-fund "$(ls "$REPO"/dist/*.tgz)"
cmp "$REPO/src/gramlot/resources/localization/localization.jsonl" "$(venv/bin/python -I -c 'import gramlot,pathlib; print(pathlib.Path(gramlot.__file__).parent)')/resources/localization/localization.jsonl"
node --input-type=module -e 'import {readFileSync} from "node:fs"; import assert from "node:assert/strict"; assert.deepEqual(readFileSync(new URL(import.meta.resolve("@gramlot/gramlot/resources/localization/localization.jsonl"))),readFileSync(process.env.REPO+"/src/gramlot/resources/localization/localization.jsonl"))'
test "$(find node_modules -path '*/prosemirror-model/package.json' | wc -l)" = 1
npm ls --depth=1 | tee "$RECORDS/npm-packages"
cat > check-package.mjs <<'JAVASCRIPT'
import assert from 'node:assert/strict';
import {existsSync, readFileSync, realpathSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
const root = realpathSync('node_modules/@gramlot/gramlot');
const manifest = JSON.parse(readFileSync(`${root}/package.json`, 'utf8'));
assert.equal(manifest.version, process.env.EXPECTED_VERSION);
for (const name of Object.keys(manifest.exports).filter(key => !key.includes('*'))) {
    const file = fileURLToPath(import.meta.resolve('@gramlot/gramlot' + name.slice(1)));
    assert.ok(existsSync(file), `${name} is exported but missing: ${file}`);
    assert.ok(realpathSync(file).startsWith(root), `${name} resolves outside the package: ${file}`);
}
await import('@gramlot/gramlot/server');
await import('@gramlot/gramlot/gramlot-server');
JAVASCRIPT
node check-package.mjs

# Lay out the repository tests over the installed packages
cd "$QUAL"
tools=$(node -p "const d = JSON.parse(require('fs').readFileSync(process.env.REPO + '/js/package.json')).devDependencies; ['jsdom', 'esbuild'].map(name => name + '@' + d[name]).join(' ')")
npm install --save-dev --save-exact --ignore-scripts --no-audit --no-fund $tools
installed=$(venv/bin/python -I -c 'import gramlot, pathlib; print(pathlib.Path(gramlot.__file__).resolve().parent)')
mkdir -p src js
ln -s "$installed" src/gramlot
for name in src dist themes assets tools; do
  ln -s "$QUAL/node_modules/@gramlot/gramlot/$name" "js/$name"
done
cp node_modules/@gramlot/gramlot/package.json js/package.json
cp -R "$REPO/js/tests" js/tests
cp -R "$REPO/tests" tests
cp -R "$REPO/themes" themes

# Test the installed wheel
cd "$QUAL"
venv/bin/python -m pytest -q -ra -p no:cacheprovider \
  tests/test_components.py \
  tests/test_editor_frames.py \
  tests/test_format.py \
  tests/test_gramlot_server.py \
  tests/test_grid_authoring.py \
  tests/test_installable_index.py \
  tests/test_multi_frame_page.py \
  tests/test_page_resources.py \
  tests/test_python_builder.py \
  tests/test_selected_containers.py \
  tests/test_settings_pane.py \
  tests/test_tree_store_authoring.py

# Test the installed npm package and its Python interoperability
source "$QUAL/venv/bin/activate"
cd "$QUAL/js"
export GRAMLOT_TEST_PYTHON="$QUAL/venv/bin/python"
files=()
for name in \
  form-stores form-state validation-engine wizard toast service-notice \
  tree-store tree-components uploader markdown-editor \
  hosted-toolbar hosted-toolbar-frames frame-messages frame-grid grid-components grid-editing grid-selection \
  selected-container border-container button-components popup menu-system \
  boolean-format intl-str-qualification \
  index-theme frame-index-pages multi-frame-page page-resources gramlot-server; do
  test -f "tests/$name.test.js"
  files+=("tests/$name.test.js")
done
node --test --test-concurrency=2 "${files[@]}"

# Check that the tested candidates are unchanged
(cd "$REPO/dist" && sha256sum --check "$RECORDS/SHA256SUMS")
