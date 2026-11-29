import { expect, test } from "bun:test"
import { createZip } from "../lib/utils/createZip"

test("createZip sets UTF-8 language encoding flag and valid MS-DOS date on headers", () => {
  const fileName = "lib.pretty/100kΩ.kicad_mod"
  const fileContent = '(footprint "100kΩ")'
  const archive = createZip({ [fileName]: fileContent })
  const view = new DataView(
    archive.buffer,
    archive.byteOffset,
    archive.byteLength,
  )
  const pathByteLength = new TextEncoder().encode(fileName).length
  const contentByteLength = new TextEncoder().encode(fileContent).length

  expect(view.getUint32(0, true)).toBe(0x04034b50)
  expect(view.getUint16(6, true) & 0x0800).toBe(0x0800)
  const localDosDate = view.getUint16(12, true)
  expect((localDosDate >> 5) & 0x0f).toBeGreaterThanOrEqual(1)
  expect(localDosDate & 0x1f).toBeGreaterThanOrEqual(1)
  expect(
    new TextDecoder().decode(archive.subarray(30, 30 + pathByteLength)),
  ).toBe(fileName)

  const centralOffset = 30 + pathByteLength + contentByteLength
  expect(view.getUint32(centralOffset, true)).toBe(0x02014b50)
  expect(view.getUint16(centralOffset + 8, true) & 0x0800).toBe(0x0800)
  const centralDosDate = view.getUint16(centralOffset + 14, true)
  expect((centralDosDate >> 5) & 0x0f).toBeGreaterThanOrEqual(1)
  expect(centralDosDate & 0x1f).toBeGreaterThanOrEqual(1)
})
