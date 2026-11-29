import { createZipHeader } from "./createZipHeader"
import { crc32 } from "./crc32"

export function createZip(files: Record<string, string>) {
  const encoder = new TextEncoder()
  const localFileHeaders: Uint8Array[] = []
  const centralDirectoryHeaders: Uint8Array[] = []
  let offset = 0

  for (const [path, content] of Object.entries(files).sort(([a], [b]) =>
    a.localeCompare(b),
  )) {
    const pathBytes = encoder.encode(path)
    const contentBytes = encoder.encode(content)
    const checksum = crc32(contentBytes)
    const localFileHeader = createZipHeader({
      signature: 0x04034b50,
      pathBytes,
      contentBytes,
      checksum,
    })
    const centralDirectoryHeader = createZipHeader({
      signature: 0x02014b50,
      pathBytes,
      contentBytes,
      checksum,
      localFileHeaderOffset: offset,
    })

    localFileHeaders.push(localFileHeader, contentBytes)
    centralDirectoryHeaders.push(centralDirectoryHeader)
    offset += localFileHeader.length + contentBytes.length
  }

  const centralDirectoryOffset = offset
  const centralDirectorySize = centralDirectoryHeaders.reduce(
    (size, header) => size + header.length,
    0,
  )
  const endOfCentralDirectory = new Uint8Array(22)
  const view = new DataView(endOfCentralDirectory.buffer)
  view.setUint32(0, 0x06054b50, true)
  view.setUint16(8, centralDirectoryHeaders.length, true)
  view.setUint16(10, centralDirectoryHeaders.length, true)
  view.setUint32(12, centralDirectorySize, true)
  view.setUint32(16, centralDirectoryOffset, true)

  const chunks = [
    ...localFileHeaders,
    ...centralDirectoryHeaders,
    endOfCentralDirectory,
  ]
  const totalSize = chunks.reduce((total, chunk) => total + chunk.length, 0)
  const output = new Uint8Array(totalSize)
  let writeOffset = 0
  for (const chunk of chunks) {
    output.set(chunk, writeOffset)
    writeOffset += chunk.length
  }
  return output
}
