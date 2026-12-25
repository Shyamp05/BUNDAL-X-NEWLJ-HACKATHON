// Compact zero-dependency ISO/IEC 18004 QR Code Generator (Byte mode, ECC Level L, Versions 1-6)
// Supports up to 134 UTF-8 bytes — plenty for UPI payment URIs and Guest Table Menu links.
// Renders crisp inline SVG with zero network calls or external libraries.
(function (global) {
  "use strict";

  // Total data codewords & ECC codewords per block (single block for V1-V5 L, 2 blocks for V6 L)
  const VERSIONS = {
    1: { size: 21, totalData: 19, eccPerBlock: 7, blocks: [19], align: [] },
    2: { size: 25, totalData: 34, eccPerBlock: 10, blocks: [34], align: [6, 18] },
    3: { size: 29, totalData: 55, eccPerBlock: 15, blocks: [55], align: [6, 22] },
    4: { size: 33, totalData: 80, eccPerBlock: 20, blocks: [80], align: [6, 26] },
    5: { size: 37, totalData: 108, eccPerBlock: 26, blocks: [108], align: [6, 30] },
    6: { size: 41, totalData: 136, eccPerBlock: 18, blocks: [68, 68], align: [6, 34] }
  };

  // GF(256) tables with primitive polynomial 0x11d
  const EXP = new Uint8Array(512);
  const LOG = new Uint8Array(256);
  let x = 1;
  for (let i = 0; i < 255; i++) {
    EXP[i] = x;
    LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];

  function gfMul(a, b) {
    return a === 0 || b === 0 ? 0 : EXP[LOG[a] + LOG[b]];
  }

  function rsGeneratorPoly(degree) {
    let poly = [1];
    for (let i = 0; i < degree; i++) {
      const next = new Array(poly.length + 1).fill(0);
      const factor = EXP[i];
      for (let j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], factor);
      }
      poly = next;
    }
    return poly;
  }

  function rsRemainder(data, eccLen) {
    const gen = rsGeneratorPoly(eccLen);
    const res = new Uint8Array(eccLen);
    for (let i = 0; i < data.length; i++) {
      const factor = data[i] ^ res[0];
      res.copyWithin(0, 1);
      res[eccLen - 1] = 0;
      if (factor !== 0) {
        for (let j = 0; j < eccLen; j++) {
          res[j] ^= gfMul(gen[j + 1], factor);
        }
      }
    }
    return Array.from(res);
  }

  function toUtf8Bytes(str) {
    if (typeof TextEncoder !== "undefined") {
      return Array.from(new TextEncoder().encode(str));
    }
    return Array.from(unescape(encodeURIComponent(str))).map(c => c.charCodeAt(0));
  }

  function pickVersion(byteLen) {
    for (let v = 1; v <= 6; v++) {
      // Byte mode indicator (4 bits) + length (8 bits) = 12 bits -> need byteLen + 2 bytes max capacity
      if (byteLen + 2 <= VERSIONS[v].totalData) return v;
    }
    throw new Error("QR payload too long for versions 1-6: " + byteLen + " bytes");
  }

  function buildCodewords(bytes, v) {
    const spec = VERSIONS[v];
    const bits = [];
    const pushBits = (val, len) => {
      for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1);
    };
    pushBits(0b0100, 4); // Byte mode
    pushBits(bytes.length, 8);
    for (const b of bytes) pushBits(b, 8);

    const maxBits = spec.totalData * 8;
    const term = Math.min(4, maxBits - bits.length);
    for (let i = 0; i < term; i++) bits.push(0);
    while (bits.length % 8 !== 0) bits.push(0);

    const data = [];
    for (let i = 0; i < bits.length; i += 8) {
      let val = 0;
      for (let j = 0; j < 8; j++) val = (val << 1) | bits[i + j];
      data.push(val);
    }
    const pads = [0xec, 0x11];
    let p = 0;
    while (data.length < spec.totalData) {
      data.push(pads[p & 1]);
      p++;
    }

    // Split into RS blocks & interleave
    const dataBlocks = [];
    const eccBlocks = [];
    let offset = 0;
    for (const blen of spec.blocks) {
      const blk = data.slice(offset, offset + blen);
      offset += blen;
      dataBlocks.push(blk);
      eccBlocks.push(rsRemainder(blk, spec.eccPerBlock));
    }

    const final = [];
    const maxDataLen = Math.max(...dataBlocks.map(b => b.length));
    for (let i = 0; i < maxDataLen; i++) {
      for (const blk of dataBlocks) if (i < blk.length) final.push(blk[i]);
    }
    for (let i = 0; i < spec.eccPerBlock; i++) {
      for (const blk of eccBlocks) if (i < blk.length) final.push(blk[i]);
    }
    return final;
  }

  function makeMatrix(size) {
    return Array.from({ length: size }, () => new Int8Array(size).fill(-1));
  }

  function placeFinder(mat, isFunc, r0, c0) {
    const size = mat.length;
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = r0 + dr, c = c0 + dc;
        if (r < 0 || r >= size || c < 0 || c >= size) continue;
        const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        let dark = false;
        if (inOuter) {
          dark = dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4);
        }
        mat[r][c] = dark ? 1 : 0;
        isFunc[r][c] = 1;
      }
    }
  }

  function placeAlignment(mat, isFunc, r0, c0) {
    for (let dr = -2; dr <= 2; dr++) {
      for (let dc = -2; dc <= 2; dc++) {
        const dark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
        mat[r0 + dr][c0 + dc] = dark ? 1 : 0;
        isFunc[r0 + dr][c0 + dc] = 1;
      }
    }
  }

  function reserveFormat(isFunc, size) {
    for (let i = 0; i < 9; i++) {
      if (i !== 6) {
        isFunc[8][i] = 1;
        isFunc[i][8] = 1;
      }
    }
    for (let i = 0; i < 8; i++) {
      isFunc[8][size - 1 - i] = 1;
      isFunc[size - 1 - i][8] = 1;
    }
  }

  function writeFormatBits(mat, mask) {
    const size = mat.length;
    // ECC Level L = 01, mask = 3 bits
    const data = (0b01 << 3) | mask;
    let rem = data << 10;
    const poly = 0b10100110111;
    for (let i = 4; i >= 0; i--) {
      if ((rem >>> (i + 10)) & 1) rem ^= poly << i;
    }
    const bits = ((data << 10) | rem) ^ 0b101010000010010;

    for (let i = 0; i <= 5; i++) mat[8][i] = (bits >>> (14 - i)) & 1;
    mat[8][7] = (bits >>> 8) & 1;
    mat[8][8] = (bits >>> 7) & 1;
    mat[7][8] = (bits >>> 6) & 1;
    for (let i = 9; i < 15; i++) mat[14 - i][8] = (bits >>> (14 - i)) & 1;

    for (let i = 0; i < 7; i++) mat[size - 1 - i][8] = (bits >>> (14 - i)) & 1;
    for (let i = 7; i < 15; i++) mat[8][size - 15 + i] = (bits >>> (14 - i)) & 1;
    mat[size - 8][8] = 1; // Dark module
  }

  function maskBit(mask, r, c) {
    switch (mask) {
      case 0: return (r + c) % 2 === 0;
      case 1: return r % 2 === 0;
      case 2: return c % 3 === 0;
      case 3: return (r + c) % 3 === 0;
      default: return false;
    }
  }

  function penaltyScore(mat) {
    const n = mat.length;
    let score = 0;
    for (let r = 0; r < n; r++) {
      let run = 1;
      for (let c = 1; c < n; c++) {
        if (mat[r][c] === mat[r][c - 1]) run++;
        else { if (run >= 5) score += 3 + (run - 5); run = 1; }
      }
      if (run >= 5) score += 3 + (run - 5);
    }
    for (let c = 0; c < n; c++) {
      let run = 1;
      for (let r = 1; r < n; r++) {
        if (mat[r][c] === mat[r - 1][c]) run++;
        else { if (run >= 5) score += 3 + (run - 5); run = 1; }
      }
      if (run >= 5) score += 3 + (run - 5);
    }
    for (let r = 0; r < n - 1; r++) {
      for (let c = 0; c < n - 1; c++) {
        const v = mat[r][c];
        if (v === mat[r][c + 1] && v === mat[r + 1][c] && v === mat[r + 1][c + 1]) score += 3;
      }
    }
    return score;
  }

  function encode(text) {
    const bytes = toUtf8Bytes(String(text || ""));
    const v = pickVersion(bytes.length);
    const spec = VERSIONS[v];
    const size = spec.size;
    const cw = buildCodewords(bytes, v);
    const mat = makeMatrix(size);
    const isFunc = Array.from({ length: size }, () => new Uint8Array(size));

    placeFinder(mat, isFunc, 0, 0);
    placeFinder(mat, isFunc, 0, size - 7);
    placeFinder(mat, isFunc, size - 7, 0);

    // Timing patterns
    for (let i = 8; i < size - 8; i++) {
      const bit = i % 2 === 0 ? 1 : 0;
      mat[6][i] = bit; isFunc[6][i] = 1;
      mat[i][6] = bit; isFunc[i][6] = 1;
    }

    // Alignment patterns
    if (spec.align.length) {
      const last = spec.align[spec.align.length - 1];
      placeAlignment(mat, isFunc, last, last);
    }

    mat[size - 8][8] = 1;
    isFunc[size - 8][8] = 1;
    reserveFormat(isFunc, size);

    // Zigzag data placement
    const dataBits = [];
    for (const byte of cw) {
      for (let b = 7; b >= 0; b--) dataBits.push((byte >>> b) & 1);
    }
    let idx = 0;
    let up = true;
    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (let vert = 0; vert < size; vert++) {
        const r = up ? size - 1 - vert : vert;
        for (let lr = 0; lr < 2; lr++) {
          const c = right - lr;
          if (!isFunc[r][c]) {
            mat[r][c] = idx < dataBits.length ? dataBits[idx++] : 0;
          }
        }
      }
      up = !up;
    }

    // Pick lowest-penalty mask among 0..3
    let bestMat = null;
    let bestScore = Infinity;
    for (let m = 0; m < 4; m++) {
      const copy = mat.map(row => Int8Array.from(row));
      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
          if (!isFunc[r][c] && maskBit(m, r, c)) copy[r][c] ^= 1;
        }
      }
      writeFormatBits(copy, m);
      const sc = penaltyScore(copy);
      if (sc < bestScore) {
        bestScore = sc;
        bestMat = copy;
      }
    }
    return bestMat;
  }

  function renderQRSVG(text, px = 180, fg = "#15171A", bg = "#FFFFFF") {
    const mat = encode(text);
    const n = mat.length;
    const quiet = 3;
    const view = n + quiet * 2;
    let rects = "";
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (mat[r][c] === 1) {
          rects += `<rect x="${c + quiet}" y="${r + quiet}" width="1" height="1"/>`;
        }
      }
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${view} ${view}" width="${px}" height="${px}" shape-rendering="crispEdges" role="img" aria-label="QR Code"><rect width="${view}" height="${view}" fill="${bg}"/><g fill="${fg}">${rects}</g></svg>`;
  }

  global.BundalQR = { encode, renderSVG: renderQRSVG };
})(window);
