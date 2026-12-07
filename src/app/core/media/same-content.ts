/** Vrai si les deux fichiers ont exactement le même contenu (octet par octet). */
export async function sameContent(a: Blob | null | undefined, b: Blob): Promise<boolean> {
  if (!(a instanceof Blob) || a.size !== b.size) return false;
  const [left, right] = await Promise.all([a.arrayBuffer(), b.arrayBuffer()]);
  const x = new Uint8Array(left);
  const y = new Uint8Array(right);
  for (let i = 0; i < x.length; i++) {
    if (x[i] !== y[i]) return false;
  }
  return true;
}
