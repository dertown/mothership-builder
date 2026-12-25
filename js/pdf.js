"use strict";
// A small PDF writer: text, boxes, and fillable form fields, using the fonts built into every PDF reader.
// Coordinates are in points from the top left of the page.

const CP1252 = { "€": 128, "‚": 130, "ƒ": 131, "„": 132, "…": 133, "†": 134, "‡": 135, "ˆ": 136, "‰": 137, "Š": 138, "‹": 139, "Œ": 140, "Ž": 142, "‘": 145, "’": 146, "“": 147, "”": 148, "•": 149, "–": 150, "—": 151, "˜": 152, "™": 153, "š": 154, "›": 155, "œ": 156, "ž": 158, "Ÿ": 159, "−": 45 };

/** Characters as font codes. Unknown accents are dropped; anything else unknown becomes "?". */
function toCodes(str) {
  const code = ch => { const n = ch.codePointAt(0); return (n >= 32 && n < 127) || (n >= 160 && n < 256) ? n : CP1252[ch]; };
  const out = [];
  for (const ch of String(str).normalize("NFC")) {
    const direct = code(ch) ?? ({ "ł": 108, "Ł": 76, "đ": 100, "Đ": 68, "ı": 105, "\t": 32 })[ch];
    out.push(direct ?? code(ch.normalize("NFD")[0]) ?? 63);
  }
  return out;
}
const canPrint = str => !/\?/.test(String.fromCharCode(...toCodes(String(str).replace(/[?\n\r]/g, ""))));
const hex = codes => `<${codes.map(c => c.toString(16).padStart(2, "0")).join("")}>`;
const utf16 = str => { let s = "<FEFF"; for (let i = 0; i < str.length; i++) s += str.charCodeAt(i).toString(16).padStart(4, "0"); return s + ">"; };
const num = n => String(Math.round(n * 100) / 100);

function textWidth(str, size, bold) {
  const widths = bold ? FONT_WIDTHS.bold : FONT_WIDTHS.regular;
  return toCodes(str).reduce((sum, c) => sum + widths[c - 32], 0) * size / 1000;
}

function wrapText(str, size, width, bold) {
  const lines = [];
  for (const part of String(str).split(/\r?\n/)) {
    let line = "";
    for (let word of part.split(" ")) {
      const next = line ? `${line} ${word}` : word;
      if (textWidth(next, size, bold) <= width) { line = next; continue; }
      if (line) lines.push(line);
      while (textWidth(word, size, bold) > width && word.length > 1) {
        let n = word.length - 1;
        while (n > 1 && textWidth(word.slice(0, n), size, bold) > width) n--;
        lines.push(word.slice(0, n));
        word = word.slice(n);
      }
      line = word;
    }
    lines.push(line);
  }
  return lines;
}

class PdfDoc {
  constructor(title) {
    this.width = 612; this.height = 792; this.title = title;
    this.pages = []; this.fieldNames = new Set();
    this.addPage();
  }
  addPage() { this.page = { ops: [], fields: [] }; this.pages.push(this.page); }
  op(s) { this.page.ops.push(s); }

  rect(x, y, w, h, { fill, stroke, line = 0.8 } = {}) {
    const box = `${num(x)} ${num(this.height - y - h)} ${num(w)} ${num(h)} re`;
    if (fill != null) this.op(`${fill} g ${box} f`);
    if (stroke != null) this.op(`${stroke} G ${line} w ${box} S`);
  }
  line(x1, y1, x2, y2, { gray = 0, width = 0.8 } = {}) {
    this.op(`${gray} G ${width} w ${num(x1)} ${num(this.height - y1)} m ${num(x2)} ${num(this.height - y2)} l S`);
  }
  /** A smooth line that leaves and arrives horizontally. */
  curve(x1, y1, x2, y2, { gray = 0, width = 0.8 } = {}) {
    const m = (x1 + x2) / 2, a = num(this.height - y1), b = num(this.height - y2);
    this.op(`${gray} G ${width} w ${num(x1)} ${a} m ${num(m)} ${a} ${num(m)} ${b} ${num(x2)} ${b} c S`);
  }
  /** One line of text; y is the baseline. Shrinks to maxWidth if given. */
  text(str, x, y, size, { bold = false, gray = 0, align = "left", maxWidth } = {}) {
    let w = textWidth(str, size, bold);
    if (maxWidth && w > maxWidth) { size *= maxWidth / w; w = maxWidth; }
    if (align === "center") x -= w / 2;
    if (align === "right") x -= w;
    this.op(`BT ${gray} g /${bold ? "HeBo" : "Helv"} ${num(size)} Tf ${num(x)} ${num(this.height - y)} Td ${hex(toCodes(str))} Tj ET`);
  }
  /** Wrapped text; y is the top. Returns the y below the last line. */
  paragraph(str, x, y, width, size, opts = {}) {
    const lead = size * 1.25;
    for (const line of wrapText(str, size, width, opts.bold)) { this.text(line, x, y + size * 0.9, size, opts); y += lead; }
    return y;
  }

  field(name, x, y, w, h, value = "", { size = 10, align = "left", multiline = false, bold = false } = {}) {
    if (this.fieldNames.has(name)) throw new Error(`Duplicate PDF field: ${name}`);
    this.fieldNames.add(name);
    value = String(value ?? "");
    const pad = 3, inner = w - pad * 2;
    let lines;
    if (multiline) {
      while (size > 5 && wrapText(value, size, inner, bold).length * size * 1.16 > h - 4) size -= 0.5;
      lines = wrapText(value, size, inner, bold);
    } else {
      const tw = textWidth(value, size, bold);
      if (tw > inner) size = Math.max(4, size * inner / tw);
      lines = [value];
    }
    size = Math.floor(size * 10) / 10;
    const font = bold ? "HeBo" : "Helv", lead = size * 1.16;
    let ap = `/Tx BMC q 1 1 ${num(w - 2)} ${num(h - 2)} re W n BT /${font} ${size} Tf 0 g `, px = 0, py = 0;
    lines.forEach((line, i) => {
      const lw = textWidth(line, size, bold);
      const lx = align === "center" ? (w - lw) / 2 : align === "right" ? w - pad - lw : pad;
      const ly = multiline ? h - 2 - size * 0.95 - i * lead : (h - size * 0.72) / 2;
      ap += `${num(lx - px)} ${num(ly - py)} Td ${hex(toCodes(line))} Tj `;
      px = lx; py = ly;
    });
    this.page.fields.push({ kind: "text", name, x, y, w, h, value, ap: ap + "ET Q EMC", da: `/${font} ${size} Tf 0 g`,
      q: { left: 0, center: 1, right: 2 }[align], flags: multiline ? 4096 : 0 });
  }
  checkbox(name, x, y, size, checked) {
    if (this.fieldNames.has(name)) throw new Error(`Duplicate PDF field: ${name}`);
    this.fieldNames.add(name);
    this.page.fields.push({ kind: "check", name, x, y, w: size, h: size, checked });
  }

  /** The finished file as an ASCII string. */
  build() {
    const objs = [];
    const reserve = () => objs.push(null);
    const put = body => objs.push(body);
    const stream = (dict, data) => put(`<< ${dict} /Length ${data.length} >>\nstream\n${data}\nendstream`);
    const catalog = reserve(), pageTree = reserve();
    const font = n => put(`<< /Type /Font /Subtype /Type1 /BaseFont /${n} /Encoding /WinAnsiEncoding >>`);
    const helv = font("Helvetica"), hebo = font("Helvetica-Bold");
    const fonts = `/Font << /Helv ${helv} 0 R /HeBo ${hebo} 0 R >>`;
    const kids = [], fields = [];
    for (const page of this.pages) {
      const content = stream("", page.ops.join("\n")), id = reserve(), annots = [];
      for (const f of page.fields) {
        const rect = `/Rect [${num(f.x)} ${num(this.height - f.y - f.h)} ${num(f.x + f.w)} ${num(this.height - f.y)}]`;
        const common = `/Type /Annot /Subtype /Widget ${rect} /F 4 /P ${id} 0 R /T ${utf16(f.name)} /TU ${utf16(f.name)}`;
        const box = `/Type /XObject /Subtype /Form /BBox [0 0 ${num(f.w)} ${num(f.h)}]`;
        if (f.kind === "text") {
          const ap = stream(`${box} /Resources << ${fonts} >>`, f.ap);
          annots.push(put(`<< ${common} /FT /Tx /Ff ${f.flags} /Q ${f.q} /DA (${f.da}) /V ${utf16(f.value)} /AP << /N ${ap} 0 R >> >>`));
        } else {
          const i = f.w * 0.22, e = f.w - i;
          const on = stream(box, `0 g ${num(i)} ${num(i)} ${num(e - i)} ${num(e - i)} re f`), off = stream(box, "");
          const state = f.checked ? "/Yes" : "/Off";
          annots.push(put(`<< ${common} /FT /Btn /V ${state} /AS ${state} /MK << /CA (n) >> /AP << /N << /Yes ${on} 0 R /Off ${off} 0 R >> >> >>`));
        }
      }
      fields.push(...annots); kids.push(id);
      objs[id - 1] = `<< /Type /Page /Parent ${pageTree} 0 R /MediaBox [0 0 ${this.width} ${this.height}] /Resources << ${fonts} >> /Contents ${content} 0 R /Annots [${annots.map(a => `${a} 0 R`).join(" ")}] >>`;
    }
    objs[pageTree - 1] = `<< /Type /Pages /Count ${kids.length} /Kids [${kids.map(k => `${k} 0 R`).join(" ")}] >>`;
    objs[catalog - 1] = `<< /Type /Catalog /Pages ${pageTree} 0 R /Lang (en) /ViewerPreferences << /DisplayDocTitle true >> /AcroForm << /Fields [${fields.map(a => `${a} 0 R`).join(" ")}] /DR << ${fonts} >> /DA (/Helv 10 Tf 0 g) >> >>`;
    const info = put(`<< /Title ${utf16(this.title)} >>`);

    let out = "%PDF-1.7\n";
    const offsets = objs.map((body, i) => { const at = out.length; out += `${i + 1} 0 obj\n${body}\nendobj\n`; return at; });
    const xref = out.length;
    out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offsets.map(o => `${String(o).padStart(10, "0")} 00000 n \n`).join("")}`;
    return out + `trailer\n<< /Size ${objs.length + 1} /Root ${catalog} 0 R /Info ${info} 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  }
}
