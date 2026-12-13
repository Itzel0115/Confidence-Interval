/* 純 JS IEEE 802.3 CRC32（反射多項式 0xEDB88320），輸入以 UTF-8 編碼；輸出 8 位小寫十六進位（左補 0）。
   與 Python zlib.crc32、verify_sp5.R 的 Base R 版逐位元一致。 */
const TABLE: Uint32Array = (() => {
  const t = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    t[n] = c >>> 0
  }
  return t
})()

export function crc32(text: string): number {
  const bytes = new TextEncoder().encode(text)
  let c = 0xffffffff
  for (const b of bytes) c = TABLE[(c ^ b) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

export const crc32Hex = (text: string) => crc32(text).toString(16).padStart(8, '0')
