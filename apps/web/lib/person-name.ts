// The rule for a person's name on the public forms, the same as the API's (app/schemas/person_name.py):
// words of letters (any language, Hindi too), each space right after a letter: "Anjali Rani Kapoor".
// No digits, symbols or titles like "Dr."; a space at the end is fine, at the start or doubled is not.
// Reviews may also join two people with "&": "Anjali & Rohit Kapoor".
const WORD = /^\p{L}[\p{L}\p{M}]*$/u; // \p{M}: the marks that join letters, like Hindi vowel signs

export const NAME_ERROR = "Please use letters only in your name, with one space between words.";

export function isValidName(name: string, { allowAnd = false } = {}): boolean {
  const words = name.replace(/ +$/, "").split(" "); // a space at the start or doubled leaves an empty "word"
  const last = words.length - 1;
  return words.every((w, i) => WORD.test(w) || (allowAnd && w === "&" && i > 0 && i < last));
}
