"use strict";

function readVarint(buf, i) {
  let n = 0n;
  let shift = 0n;
  while (i < buf.length) {
    const b = buf[i++];
    n |= BigInt(b & 0x7f) << shift;
    if ((b & 0x80) === 0) return [n, i];
    shift += 7n;
    if (shift > 70n) throw new Error("varint too long");
  }
  throw new Error("truncated varint");
}

function parseFields(buf) {
  const bytes = Buffer.isBuffer(buf) ? buf : Buffer.from(buf);
  let i = 0;
  const fields = [];
  while (i < bytes.length) {
    let key;
    [key, i] = readVarint(bytes, i);
    const field = Number(key >> 3n);
    const wire = Number(key & 7n);
    if (wire === 0) {
      let value;
      [value, i] = readVarint(bytes, i);
      fields.push({ field, wire, value });
    } else if (wire === 1) {
      fields.push({ field, wire, value: bytes.subarray(i, i + 8) });
      i += 8;
    } else if (wire === 2) {
      let len;
      [len, i] = readVarint(bytes, i);
      const n = Number(len);
      fields.push({ field, wire, value: bytes.subarray(i, i + n) });
      i += n;
    } else if (wire === 5) {
      fields.push({ field, wire, value: bytes.subarray(i, i + 4) });
      i += 4;
    } else {
      throw new Error(`unsupported wire type ${wire}`);
    }
  }
  return fields;
}

function firstBytes(fields, field) {
  const hit = fields.find((f) => f.field === field && f.wire === 2);
  return hit ? hit.value : null;
}

function firstString(fields, field) {
  const bytes = firstBytes(fields, field);
  return bytes ? bytes.toString("utf8") : "";
}

function parseSpecifics(buf) {
  const fields = parseFields(buf);
  const guid = firstString(fields, 1);
  const groupBuf = firstBytes(fields, 4);
  const tabBuf = firstBytes(fields, 5);
  if (groupBuf) {
    const group = parseFields(groupBuf);
    return {
      guid,
      kind: "group",
      title: firstString(group, 2),
      url: "",
      groupGuid: guid,
    };
  }
  if (tabBuf) {
    const tab = parseFields(tabBuf);
    return {
      guid,
      kind: "tab",
      title: firstString(tab, 4),
      url: firstString(tab, 3),
      groupGuid: firstString(tab, 1),
    };
  }
  return null;
}

function parseSavedTabGroupData(buf) {
  const fields = parseFields(buf);
  const specifics = firstBytes(fields, 2);
  if (specifics) {
    const parsed = parseSpecifics(specifics);
    if (parsed) return parsed;
  }
  return parseSpecifics(buf);
}

function encodeVarint(value) {
  let n = BigInt(value);
  const out = [];
  while (n >= 0x80n) {
    out.push(Number((n & 0x7fn) | 0x80n));
    n >>= 7n;
  }
  out.push(Number(n));
  return Buffer.from(out);
}

function encodeBytes(field, buf) {
  const payload = Buffer.isBuffer(buf) ? buf : Buffer.from(buf);
  return Buffer.concat([
    encodeVarint((field << 3) | 2),
    encodeVarint(payload.length),
    payload,
  ]);
}

function encodeString(field, text) {
  return encodeBytes(field, Buffer.from(String(text), "utf8"));
}

function encodeSavedTabGroupData({ guid, kind, title, url, groupGuid }) {
  let specifics;
  if (kind === "group") {
    const group = encodeString(2, title || "");
    specifics = Buffer.concat([encodeString(1, guid), encodeBytes(4, group)]);
  } else {
    const tab = Buffer.concat([
      encodeString(1, groupGuid),
      encodeString(3, url || ""),
      encodeString(4, title || ""),
    ]);
    specifics = Buffer.concat([encodeString(1, guid), encodeBytes(5, tab)]);
  }
  return encodeBytes(2, specifics);
}

module.exports = {
  parseFields,
  parseSavedTabGroupData,
  encodeSavedTabGroupData,
};
