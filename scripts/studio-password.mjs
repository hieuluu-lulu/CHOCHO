/**
 * Changes who may enter the workshop at /studio/. Run it as
 *
 *   npm run studio:password -- <name> [password]
 *
 * Without a password it makes one up. The password is printed once and stored nowhere; the project
 * only keeps what PBKDF2 makes of it, in src/studio/gate/studioKey.ts.
 */
import { pbkdf2Sync, randomBytes, randomInt } from 'node:crypto';
import { writeFileSync } from 'node:fs';

const ROUNDS = 600_000;
const WORDS =
  'banh bap bong buoi cam canh chanh chuoi cong dua ghe gio hoa keo khoai lua mai may mia nang ngo non oi quat rau sao sen sim soi song trang trau tre vit xoai yen'.split(
    ' ',
  );

const [name = 'chocho', given] = process.argv.slice(2);
if (!/^[a-z0-9]{2,20}$/.test(name)) {
  process.stderr.write('The name takes 2 to 20 small letters and digits.\n');
  process.exit(1);
}
const word = () => WORDS[randomInt(WORDS.length)];
const password = (
  given ?? `${word()}-${word()}-${word()}-${word()}-${word()}-${randomInt(1000, 10_000)}`
).normalize('NFC');
if (password.length < 10) {
  process.stderr.write('The password takes 10 characters or more.\n');
  process.exit(1);
}

const salt = randomBytes(16);
const digest = pbkdf2Sync(password, salt, ROUNDS, 32, 'sha256');
writeFileSync(
  new URL('../src/studio/gate/studioKey.ts', import.meta.url),
  `import type { StudioKey } from './gate';

/** Written by \`npm run studio:password\`. The password itself is kept by whoever was told it. */
export const STUDIO_KEY: StudioKey = {
  name: '${name}',
  salt: '${salt.toString('base64')}',
  rounds: ${ROUNDS.toLocaleString('en').replaceAll(',', '_')},
  digest: '${digest.toString('base64')}',
};
`,
);
process.stdout.write(`Name: ${name}\nPassword: ${password}\n`);
