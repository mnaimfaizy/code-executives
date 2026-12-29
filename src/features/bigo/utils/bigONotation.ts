const POWERS: Record<string, string> = { '²': '^2', '³': '^3', ⁿ: '^n' };

/** One spelling for an answer: "O(n^2)" equals "O(n²)", and "O(n*W)" equals "O(nW)". */
const normalize = (answer: string): string =>
  answer
    .toLowerCase()
    .replace(/[²³ⁿ]/g, (sign) => POWERS[sign])
    .replace(/[\s*×·]/g, '');

export const isSameBigO = (a: string, b: string): boolean => normalize(a) === normalize(b);
