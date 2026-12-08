// Comprueba que las copias de los contratos son los bytes del build pack (BUILD.md, regla 1).
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const CONTRACTS = {
  // asset:c4-descriptor.md del build pack de Portal de Reservas, 1.11.1 (pack_revision 26603f2757b597683ee71f83208025035e456a3c273d95a698d5748989dddf89)
  'architecture/c4-descriptor.md': '275d01b298dcd58eff8fd30b7d398881f16e6a5dc1f58d4970e4add5b6d1a93e',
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
