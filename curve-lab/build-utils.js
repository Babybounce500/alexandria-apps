export function safeTemplateReplace(template, token, value) {
  const first = template.indexOf(token);
  if (first < 0) throw new Error(`Missing template token: ${token}`);
  if (template.indexOf(token, first + token.length) >= 0) throw new Error(`Duplicate template token: ${token}`);
  return template.replace(token, () => value);
}

export function inlineExports(source) {
  return source.replace(/^export\s+/gm, () => '');
}
