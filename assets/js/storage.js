// localStorage wrapper. Storage can be blocked or full, so every call is guarded.
const PREFIX = 'tailoring';

export function load(section, name, fallback) {
  try {
    const raw = localStorage.getItem(`${PREFIX}:${section}:${name}`);
    return raw == null ? fallback : (JSON.parse(raw) ?? fallback);
  } catch {
    return fallback;
  }
}

/** Returns false when the value could not be stored. */
export function save(section, name, value) {
  try {
    localStorage.setItem(`${PREFIX}:${section}:${name}`, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function remove(section, name) {
  try {
    localStorage.removeItem(`${PREFIX}:${section}:${name}`);
  } catch {
    // Nothing to clean up when storage is unavailable.
  }
}

export function downloadJson(filename, value) {
  const url = URL.createObjectURL(new Blob([`${JSON.stringify(value, null, 2)}\n`], { type: 'application/json' }));
  const link = Object.assign(document.createElement('a'), { href: url, download: filename });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
