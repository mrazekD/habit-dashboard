export const dayWord = (n: number) => (n === 1 ? 'den' : n >= 2 && n <= 4 ? 'dny' : 'dní');
export const weekWord = (n: number) => (n === 1 ? 'týden' : n >= 2 && n <= 4 ? 'týdny' : 'týdnů');
