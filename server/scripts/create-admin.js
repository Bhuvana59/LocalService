const path = require('path');
const readline = require('node:readline/promises');
const bcrypt = require('bcrypt');
const { validateRegisterInput } = require('../utils/validators');

require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') });

const { supabase } = require('../config/db');

function ask(question) {
  const prompt = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  return prompt.question(question).finally(() => prompt.close());
}

function askSecret(question) {
  if (!process.stdin.isTTY || !process.stdout.isTTY) {
    return Promise.reject(
      new Error('Run this command in an interactive terminal to enter the password securely.')
    );
  }

  return new Promise((resolve, reject) => {
    const input = process.stdin;
    let value = '';
    process.stdout.write(question);
    input.setRawMode(true);
    input.resume();

    function finish(error) {
      input.removeListener('data', onData);
      input.setRawMode(false);
      input.pause();
      process.stdout.write('\n');
      if (error) reject(error);
      else resolve(value);
    }

    function onData(data) {
      for (const character of data.toString('utf8')) {
        if (character === '\u0003') {
          finish(new Error('Admin setup cancelled.'));
          return;
        }
        if (character === '\r' || character === '\n') {
          finish();
          return;
        }
        if (character === '\u007f' || character === '\b') {
          value = Array.from(value).slice(0, -1).join('');
        } else if (character >= ' ') {
          value += character;
        }
      }
    }

    input.on('data', onData);
  });
}

async function provisionAdmin() {
  const email = (await ask('Admin email: ')).trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('Enter a valid email address.');
  }

  const { data: existingUser, error: lookupError } = await supabase
    .from('users')
    .select('id, role, is_active')
    .eq('email', email)
    .maybeSingle();
  if (lookupError) throw lookupError;

  if (existingUser) {
    if (Number(existingUser.is_active) !== 1) {
      throw new Error('This account is inactive. Activate it before granting admin access.');
    }
    if (existingUser.role === 'admin') {
      throw new Error('An active admin account already exists for that email.');
    }

    const confirmation = await ask(
      `This account currently has the "${existingUser.role}" role. Type its email to promote it: `
    );
    if (confirmation.trim().toLowerCase() !== email) {
      throw new Error('Email confirmation did not match; no changes were made.');
    }

    const { error: updateError } = await supabase
      .from('users')
      .update({ role: 'admin' })
      .eq('id', existingUser.id);
    if (updateError) throw updateError;

    console.log(`Promoted ${email} to admin. Their existing password is unchanged.`);
    return;
  }

  const fullName = (await ask('Admin full name: ')).trim();
  const phone = (await ask('Admin phone number: ')).trim();
  const password = await askSecret('Admin password (minimum 8 characters): ');
  const confirmation = await askSecret('Confirm admin password: ');
  if (password !== confirmation) {
    throw new Error('Passwords do not match.');
  }

  const validation = validateRegisterInput({
    full_name: fullName,
    email,
    phone,
    password,
    role: 'customer',
  });
  if (!validation.isValid) {
    throw new Error(Object.values(validation.errors).join(' '));
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const { data: createdUser, error: createError } = await supabase
    .from('users')
    .insert({
      full_name: fullName,
      email,
      phone,
      password_hash: passwordHash,
      role: 'admin',
      is_active: 1,
    })
    .select('id')
    .single();
  if (createError) throw createError;

  console.log(`Created admin account ${email} (user ID ${createdUser.id}).`);
}

async function resetAdminPassword() {
  const email = (await ask('Active admin email: ')).trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('Enter a valid email address.');
  }

  const { data: user, error: lookupError } = await supabase
    .from('users')
    .select('id, role, is_active')
    .eq('email', email)
    .maybeSingle();
  if (lookupError) throw lookupError;
  if (!user || user.role !== 'admin' || Number(user.is_active) !== 1) {
    throw new Error('No active admin account was found for that email.');
  }

  const password = await askSecret('New admin password (minimum 8 characters): ');
  const confirmation = await askSecret('Confirm new admin password: ');
  if (password !== confirmation) {
    throw new Error('Passwords do not match.');
  }
  if (password.length < 8) {
    throw new Error('Password must be at least 8 characters.');
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const { error: updateError } = await supabase
    .from('users')
    .update({ password_hash: passwordHash })
    .eq('id', user.id);
  if (updateError) throw updateError;

  console.log(`Password reset for active admin account ${email}.`);
}

const operation =
  process.argv[2] === '--reset-password' ? resetAdminPassword : provisionAdmin;
operation().catch((error) => {
  console.error(`Admin setup failed: ${error.message}`);
  process.exitCode = 1;
});
