export interface ZipHeaderOptions {
  signature: number
  pathBytes: Uint8Array
  contentBytes: Uint8Array
  checksum: number
  localFileHeaderOffset?: number
}

const ZIP_UTF8_LANGUAGE_ENCODING_FLAG = 0x0800
const ZIP_EPOCH_MSDOS_DATE = 0x0021

export function createZipHeader({
  signature,
  pathBytes,
  contentBytes,
  checksum,
  localFileHeaderOffset = 0,
}: ZipHeaderOptions) {
  const isCentralDirectory = signature === 0x02014b50
  const header = new Uint8Array(
    (isCentralDirectory ? 46 : 30) + pathBytes.length,
  )
  const view = new DataView(header.buffer)
  view.setUint32(0, signature, true)

  if (isCentralDirectory) {
    view.setUint16(4, 20, true)
    view.setUint16(6, 20, true)
    view.setUint16(8, ZIP_UTF8_LANGUAGE_ENCODING_FLAG, true)
    view.setUint16(14, ZIP_EPOCH_MSDOS_DATE, true)
    view.setUint32(16, checksum, true)
    view.setUint32(20, contentBytes.length, true)
    view.setUint32(24, contentBytes.length, true)
    view.setUint16(28, pathBytes.length, true)
    view.setUint32(42, localFileHeaderOffset, true)
    header.set(pathBytes, 46)
    return header
  }

  view.setUint16(4, 20, true)
  view.setUint16(6, ZIP_UTF8_LANGUAGE_ENCODING_FLAG, true)
  view.setUint16(12, ZIP_EPOCH_MSDOS_DATE, true)
  view.setUint32(14, checksum, true)
  view.setUint32(18, contentBytes.length, true)
  view.setUint32(22, contentBytes.length, true)
  view.setUint16(26, pathBytes.length, true)
  header.set(pathBytes, 30)
  return header
}
