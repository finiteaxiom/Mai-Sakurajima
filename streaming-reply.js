function decodeJsonStringPrefix(value) {
  let output = '';
  let complete = false;
  for (let index = 0; index < value.length; index += 1) {
    const character = value[index];
    if (character === '"') {
      complete = true;
      break;
    }
    if (character !== '\\') {
      output += character;
      continue;
    }
    if (index + 1 >= value.length) break;
    const escaped = value[index + 1];
    const simple = { '"': '"', '\\': '\\', '/': '/', b: '\b', f: '\f', n: '\n', r: '\r', t: '\t' };
    if (Object.prototype.hasOwnProperty.call(simple, escaped)) {
      output += simple[escaped];
      index += 1;
      continue;
    }
    if (escaped === 'u') {
      const code = value.slice(index + 2, index + 6);
      if (!/^[0-9a-f]{4}$/i.test(code)) break;
      output += String.fromCharCode(Number.parseInt(code, 16));
      index += 5;
      continue;
    }
    output += escaped;
    index += 1;
  }
  return { text: output, complete };
}

function extractStreamingReply(rawContent, structured = true) {
  const raw = String(rawContent || '');
  if (!structured) return { text: raw, complete: false };
  const match = /"reply"\s*:\s*"/.exec(raw);
  if (!match) return { text: '', complete: false };
  return decodeJsonStringPrefix(raw.slice(match.index + match[0].length));
}

module.exports = { extractStreamingReply };
