/** Two words are the same for the eye whatever their case and accents: «Fecha» is «fecha». */
export function fold(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
}
