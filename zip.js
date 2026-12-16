// Leitor de ZIP sem bibliotecas: lê só o índice do arquivo e depois cada áudio, um por vez,
// sem carregar o ZIP inteiro na memória. Funciona com ZIPs do Finder ("Comprimir") e do Dropbox.
'use strict';

const Zip = (() => {
  const u16 = (d, o) => d.getUint16(o, true), u32 = (d, o) => d.getUint32(o, true);
  const u64 = (d, o) => u32(d, o) + u32(d, o + 4) * 2 ** 32;

  async function view(file, start, end) { return new DataView(await file.slice(start, end).arrayBuffer()); }

  // Lista as entradas: [{name, method, compSize, size, offset}]
  async function list(file) {
    const tailLen = Math.min(file.size, 65557 + 20);
    const tail = await view(file, file.size - tailLen, file.size);
    let eocd = -1;
    for (let i = tail.byteLength - 22; i >= 0; i--) if (u32(tail, i) === 0x06054b50) { eocd = i; break; }
    if (eocd < 0) throw new Error("ZIP inválido");
    let count = u16(tail, eocd + 10), cdSize = u32(tail, eocd + 12), cdOff = u32(tail, eocd + 16);
    // ZIP64 (arquivos muito grandes)
    if (cdOff === 0xffffffff || count === 0xffff) {
      const loc = eocd - 20;
      if (loc >= 0 && u32(tail, loc) === 0x07064b50) {
        const z64off = u64(tail, loc + 8);
        const z = await view(file, z64off, z64off + 56);
        count = u64(z, 32); cdSize = u64(z, 40); cdOff = u64(z, 48);
      }
    }
    const cd = await view(file, cdOff, cdOff + cdSize);
    const out = [], dec = new TextDecoder("utf-8");
    let p = 0;
    for (let n = 0; n < count && p + 46 <= cd.byteLength; n++) {
      if (u32(cd, p) !== 0x02014b50) break;
      const method = u16(cd, p + 10);
      let compSize = u32(cd, p + 20), size = u32(cd, p + 24);
      const nameLen = u16(cd, p + 28), extraLen = u16(cd, p + 30), commLen = u16(cd, p + 32);
      let offset = u32(cd, p + 42);
      const name = dec.decode(new Uint8Array(cd.buffer, cd.byteOffset + p + 46, nameLen));
      // campos ZIP64 no "extra"
      let e = p + 46 + nameLen; const eEnd = e + extraLen;
      while (e + 4 <= eEnd) {
        const id = u16(cd, e), len = u16(cd, e + 2); let q = e + 4;
        if (id === 0x0001) {
          if (size === 0xffffffff) { size = u64(cd, q); q += 8; }
          if (compSize === 0xffffffff) { compSize = u64(cd, q); q += 8; }
          if (offset === 0xffffffff) { offset = u64(cd, q); q += 8; }
        }
        e += 4 + len;
      }
      out.push({ name, method, compSize, size, offset });
      p += 46 + nameLen + extraLen + commLen;
    }
    return out;
  }

  async function read(file, entry) {
    const h = await view(file, entry.offset, entry.offset + 30);
    if (u32(h, 0) !== 0x04034b50) throw new Error("entrada ZIP inválida");
    const start = entry.offset + 30 + u16(h, 26) + u16(h, 28);
    const raw = file.slice(start, start + entry.compSize);
    if (entry.method === 0) return new Blob([await raw.arrayBuffer()]);
    if (entry.method === 8) return await new Response(raw.stream().pipeThrough(new DecompressionStream("deflate-raw"))).blob();
    throw new Error("compressão não suportada");
  }

  return { list, read };
})();
