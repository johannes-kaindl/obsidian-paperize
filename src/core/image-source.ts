// Zeitgrenze fuer hängende Ladevorgaenge im Export (kein Obsidian-Import). Die Weichen `imageSourceKind` und `imageMime` kommen aus dem Kit (`vendor/kit/image-source`).

/** Ein haengendes Laden darf den Export nicht blockieren: nach ms wird null geliefert. */
export function withTimeout<T>(p: Promise<T>, ms: number): Promise<T | null> {
  return new Promise<T | null>((resolve, reject) => {
    const timer = window.setTimeout(() => resolve(null), ms);
    p.then(
      (v) => { window.clearTimeout(timer); resolve(v); },
      (e: unknown) => { window.clearTimeout(timer); reject(e instanceof Error ? e : new Error(String(e))); },
    );
  });
}
