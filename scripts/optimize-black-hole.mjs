import { readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

const sourceUrl = new URL('../src/assets/space 3d models/black_hole.glb', import.meta.url)
const outputUrl = new URL('../src/assets/space 3d models/black_hole_optimized.glb', import.meta.url)
const source = await readFile(fileURLToPath(sourceUrl))

if (source.toString('ascii', 0, 4) !== 'glTF') throw new Error('Expected a binary GLB asset.')
const jsonLength = source.readUInt32LE(12)
const jsonType = source.readUInt32LE(16)
if (jsonType !== 0x4e4f534a) throw new Error('The first GLB chunk is not JSON.')

const document = JSON.parse(source.toString('utf8', 20, 20 + jsonLength).trim())
const extensionName = 'KHR_materials_pbrSpecularGlossiness'

for (const material of document.materials ?? []) {
  const legacy = material.extensions?.[extensionName]
  if (!legacy) continue
  material.pbrMetallicRoughness = {
    ...(material.pbrMetallicRoughness ?? {}),
    baseColorFactor: legacy.diffuseFactor ?? material.pbrMetallicRoughness?.baseColorFactor ?? [1, 1, 1, 1],
    metallicFactor: 0,
    roughnessFactor: Math.max(0.05, Math.min(1, 1 - (legacy.glossinessFactor ?? 0.5))),
  }
  if (legacy.diffuseTexture) material.pbrMetallicRoughness.baseColorTexture = legacy.diffuseTexture
  delete material.extensions[extensionName]
  if (Object.keys(material.extensions).length === 0) delete material.extensions
}

document.extensionsUsed = (document.extensionsUsed ?? []).filter((name) => name !== extensionName)
document.extensionsRequired = (document.extensionsRequired ?? []).filter((name) => name !== extensionName)
if (document.extensionsRequired.length === 0) delete document.extensionsRequired

const rawJson = Buffer.from(JSON.stringify(document), 'utf8')
const paddedLength = Math.ceil(rawJson.length / 4) * 4
const jsonChunk = Buffer.alloc(8 + paddedLength, 0x20)
jsonChunk.writeUInt32LE(paddedLength, 0)
jsonChunk.writeUInt32LE(0x4e4f534a, 4)
rawJson.copy(jsonChunk, 8)

const trailingChunks = source.subarray(20 + jsonLength)
const output = Buffer.alloc(12 + jsonChunk.length + trailingChunks.length)
source.copy(output, 0, 0, 12)
output.writeUInt32LE(output.length, 8)
jsonChunk.copy(output, 12)
trailingChunks.copy(output, 12 + jsonChunk.length)

await writeFile(fileURLToPath(outputUrl), output)
console.log(`Wrote ${fileURLToPath(outputUrl)} (${output.length.toLocaleString()} bytes)`)
