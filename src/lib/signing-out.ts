let signingOut = false;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((listener) => listener());
}

export function beginSigningOut() {
  signingOut = true;
  emit();
}

export function endSigningOut() {
  if (!signingOut) return;
  signingOut = false;
  emit();
}

export function signingOutActive() {
  return signingOut;
}

export function subscribeSigningOut(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
