import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const source = readFileSync('src/lib/i18n.ts', 'utf8');
const languages = ['en', 'fr', 'es'];
const section = (language) => {
  const start = source.indexOf(`${language}:`);
  const nextStart = languages
    .map((candidate) => source.indexOf(`${candidate}:`, start + language.length))
    .filter((index) => index > start)
    .sort((a, b) => a - b)[0];
  return source.slice(start, nextStart ?? source.indexOf('as const'));
};
const keysIn = (text) => new Set([...text.matchAll(/^\s{6}([A-Za-z][A-Za-z0-9]*):/gm)].map((match) => match[1]));

const keySets = Object.fromEntries(languages.map((language) => [language, keysIn(section(language))]));
const failures = [];
for (const language of languages) {
  for (const key of keySets.en) {
    if (!keySets[language].has(key)) failures.push(`${language}: missing ${key}`);
  }
  for (const key of keySets[language]) {
    if (!keySets.en.has(key)) failures.push(`${language}: extra ${key}`);
  }
}

const collectFiles = (directory) => readdirSync(directory, { withFileTypes: true }).flatMap((entry) =>
  entry.isDirectory() ? collectFiles(join(directory, entry.name)) : [join(directory, entry.name)],
);
const usedSource = collectFiles('src')
  .filter((file) => /\.(ts|tsx)$/.test(file))
  .map((file) => readFileSync(file, 'utf8'))
  .join('\n');
const usedKeys = new Set([...usedSource.matchAll(/t\(['"]([A-Za-z][A-Za-z0-9]*)['"]/g)].map((match) => match[1]));
for (const key of usedKeys) {
  for (const language of languages) {
    if (!keySets[language].has(key)) failures.push(`${language}: used key not defined: ${key}`);
  }
}

if (failures.length) {
  console.error(failures.join('\n'));
  process.exit(1);
}
console.log(`i18n check passed for ${languages.join(', ')} (${keySets.en.size} keys).`);
