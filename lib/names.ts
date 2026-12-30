/** Lower case without accents, so "cl" finds "Çlirim" and "be" finds "Bë…". */
const plain = (text: string) =>
  text.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase().trim();

/** True when any word of the name starts with what was typed: "bl" or "gas" finds "Bleona Gashi". */
export function matchesName(name: string, typed: string): boolean {
  const query = plain(typed);
  const full = plain(name);
  return full.startsWith(query) || full.split(/[\s-]+/).some((_, i, words) => words.slice(i).join(" ").startsWith(query));
}
