import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');

test('package exports, types, metadata, and version match the standardized layout', async () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  assert.equal(pkg.name, 'ragmotor');
  assert.match(pkg.version, /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/);
  assert.equal(pkg.type, 'module');
  assert.deepEqual(pkg.dependencies, {});
  assert.equal(pkg.types, './src/index.d.ts');
  assert.deepEqual(pkg.exports, {
    '.': {
      types: './src/index.d.ts',
      default: './src/index.js'
    }
  });
  assert.equal(pkg.sideEffects, false);
  assert.ok(fs.existsSync(path.join(root, 'src/index.d.ts')));
  assert.ok(pkg.files.includes('./src'));
  assert.ok(pkg.files.includes('./README.pt-BR.md'));
  assert.ok(pkg.files.includes('./docs/design/assets/logo.webp'));
  assert.ok(pkg.files.includes('./docs/design/assets/banner.webp'));

  const module = await import('../src/index.js');
  for (const exportName of [
    'createRagMotor',
    'RagMotorError',
    'ERROR_TYPES',
    'stemPortuguese',
    'buildRetrievalIndex',
    'searchBase',
    'prepareBase',
    'DEFAULT_RETRIEVAL_CONFIG'
  ]) {
    assert.ok(exportName in module, `missing export ${exportName}`);
  }
  assert.equal(typeof module.createRagMotor, 'function');
});
