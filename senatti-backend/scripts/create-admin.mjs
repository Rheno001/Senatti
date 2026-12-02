import readline from 'node:readline';
import { eq } from 'drizzle-orm';
import db, { pool } from '../src/config/database.js';
import { adminUsers } from '../database/schema/index.js';
import { emailSchema, normalizeEmail } from '../src/utils/emailValidator.js';
import { hashPassword } from '../src/utils/auth.js';

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg.startsWith('--')) {
      const key = arg.slice(2);
      const next = argv[i + 1];
      if (next && !next.startsWith('--')) {
        args[key] = next;
        i += 1;
      } else {
        args[key] = 'true';
      }
    }
  }
  return args;
}

function promptQuestion(rl, query) {
  return new Promise((resolve) => rl.question(query, resolve));
}

function promptHidden(query) {
  return new Promise((resolve) => {
    const stdin = process.stdin;
    const stdout = process.stdout;
    stdout.write(query);

    if (!stdin.isTTY) {
      const rl = readline.createInterface({ input: stdin, output: stdout });
      rl.question('', (answer) => {
        rl.close();
        resolve(answer);
      });
      return;
    }

    let input = '';
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding('utf8');

    function onData(char) {
      if (char === '\n' || char === '\r' || char === '\u0004') {
        stdin.setRawMode(false);
        stdin.pause();
        stdin.removeListener('data', onData);
        stdout.write('\n');
        resolve(input);
      } else if (char === '\u0003') {
        stdin.setRawMode(false);
        stdout.write('\nAborted.\n');
        process.exit(1);
      } else if (char === '\u007f' || char === '\b') {
        if (input.length > 0) {
          input = input.slice(0, -1);
          stdout.write('\b \b');
        }
      } else {
        input += char;
        stdout.write('*');
      }
    }

    stdin.on('data', onData);
  });
}

async function run() {
  const args = parseArgs(process.argv.slice(2));
  let email = args.email || process.env.ADMIN_EMAIL || '';
  let fullName = args.name || process.env.ADMIN_NAME || '';
  let password = args.password || process.env.ADMIN_INITIAL_PASSWORD || '';

  let rl = null;
  if (!email || !password) {
    rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  }

  try {
    if (!email && rl) {
      const entered = await promptQuestion(rl, 'Admin email (default: dolabisi17@gmail.com): ');
      email = entered.trim() || 'dolabisi17@gmail.com';
    }
    if (!fullName && rl) {
      const enteredName = await promptQuestion(rl, 'Full name (optional): ');
      fullName = enteredName.trim();
    }
    if (rl) {
      rl.close();
      rl = null;
    }

    if (!password) {
      password = await promptHidden('Admin password (min 12 characters): ');
    }

    const parsedEmail = emailSchema.safeParse(email);
    if (!parsedEmail.success) {
      console.error('Invalid email address:', parsedEmail.error.issues[0]?.message);
      process.exit(1);
    }

    if (typeof password !== 'string' || password.length < 12) {
      console.error('Password must be at least 12 characters long.');
      process.exit(1);
    }

    const normalizedEmail = normalizeEmail(parsedEmail.data);
    const passwordHash = hashPassword(password);

    const existing = await db
      .select({ id: adminUsers.id, email: adminUsers.email })
      .from(adminUsers)
      .where(eq(adminUsers.email, normalizedEmail))
      .limit(1);

    if (existing.length > 0) {
      const [updated] = await db
        .update(adminUsers)
        .set({
          passwordHash,
          ...(fullName ? { fullName: fullName.trim() } : {}),
          role: 'admin',
          isActive: true,
        })
        .where(eq(adminUsers.id, existing[0].id))
        .returning({
          id: adminUsers.id,
          email: adminUsers.email,
          fullName: adminUsers.fullName,
          role: adminUsers.role,
          isActive: adminUsers.isActive,
        });

      console.log('Updated existing admin account:', updated);
    } else {
      const [created] = await db
        .insert(adminUsers)
        .values({
          email: normalizedEmail,
          fullName: fullName ? fullName.trim() : null,
          passwordHash,
          role: 'admin',
          isActive: true,
        })
        .returning({
          id: adminUsers.id,
          email: adminUsers.email,
          fullName: adminUsers.fullName,
          role: adminUsers.role,
          isActive: adminUsers.isActive,
        });

      console.log('Provisioned admin account:', created);
    }
  } finally {
    if (rl) rl.close();
    await pool.end();
  }
}

run().catch((err) => {
  console.error('Failed to provision admin user:', err.message);
  process.exit(1);
});
