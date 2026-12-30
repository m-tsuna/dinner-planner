/** 食材・料理の名前を比べやすい形にそろえる（ひらがな → カタカナ、全角英数 → 半角、空白なし） */
export function normalizeFood(s: string): string {
  return s
    .normalize("NFKC")
    .replace(/[ぁ-ゖ]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60))
    .replace(/\s/g, "")
    .toLowerCase();
}
