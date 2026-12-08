// Comprueba que las copias de los contratos son los bytes del build pack (BUILD.md, regla 1).
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const CONTRACTS = {
  // asset:c4-descriptor.md del build pack de Portal de Reservas, 1.11.1 (pack_revision a0dbdd0d30fd37a5c53e02db687e34b84b8a0a09a8e5383807a12205df139138)
  'architecture/c4-descriptor.md': '0d769ec137ea198bd2ffdca2ce96fca0e85bb57ae49b8d6be7bd7d6ee934e5e2',
  // dependency:servicio-de-reservas/openapi.yaml del build pack de Portal de Reservas, 1.11.1 (misma pack_revision)
  'architecture/deps/servicio-de-reservas/openapi.yaml': '07537e884fe847a6b0ed94d4f5037e31634fe6dd3d79c08daf686d4aa98a7fc3',
};

let failed = false;
for (const [file, expected] of Object.entries(CONTRACTS)) {
  const actual = createHash('sha256').update(readFileSync(file)).digest('hex');
  if (actual !== expected) {
    console.error(`${file}: sha256 ${actual} ≠ ${expected}`);
    failed = true;
  } else console.log(`${file}: ok`);
}
process.exit(failed ? 1 : 0);
