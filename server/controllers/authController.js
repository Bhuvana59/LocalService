const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { supabase, execute } = require('../config/db');
const { validateRegisterInput, validateLoginInput } = require('../utils/validators');

const SALT_ROUNDS = 10;

/**
 * Helper to sign a JWT containing only safe user identity fields.
 */
function signAuthToken(user) {
  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET is not configured in environment variables.');
  }

  return jwt.sign(
    {
      id: user.id,
      email: user.email,
      role: user.role,
      full_name: user.full_name,
    },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
}

/**
 * POST /api/auth/register
 * Registers a new Customer or Provider.
 * For providers, inserts a linked row in `providers` with verification_status = 'pending'.
 */
async function register(req, res, next) {
  const { isValid, errors, cleanData } = validateRegisterInput(req.body);
  if (!isValid) {
    return res.status(400).json({
      success: false,
      message: 'Please fix the highlighted fields.',
      errors,
    });
  }

  try {
    const existingUser = await execute(
      supabase.from('users').select('id').eq('email', cleanData.email).maybeSingle()
    );
    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email already exists.',
        errors: { email: 'This email is already registered.' },
      });
    }

    const passwordHash = await bcrypt.hash(cleanData.password, SALT_ROUNDS);
    const registration = await execute(
      supabase.rpc('localfix_register_user', {
        p_full_name: cleanData.full_name,
        p_email: cleanData.email,
        p_phone: cleanData.phone,
        p_password_hash: passwordHash,
        p_role: cleanData.role,
        p_skills: cleanData.skills || '',
        p_service_area: cleanData.service_area || '',
      })
    );
    const user = {
      ...registration.user,
      provider: registration.provider,
    };

    const token = signAuthToken(user);

    return res.status(201).json({
      success: true,
      message: 'Account created successfully.',
      token,
      user,
    });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({
        success: false,
        message: 'An account with this email already exists.',
        errors: { email: 'This email is already registered.' },
      });
    }
    return next(err);
  }
}

/**
 * POST /api/auth/login
 * Authenticates an existing Customer, Provider, or Admin.
 */
async function login(req, res, next) {
  const { isValid, errors, cleanData } = validateLoginInput(req.body);
  if (!isValid) {
    return res.status(400).json({
      success: false,
      message: 'Please enter a valid email and password.',
      errors,
    });
  }

  try {
    // 1. Fetch user by email using a parameterized query
    const dbUser = await execute(
      supabase
        .from('users')
        .select('id, full_name, email, phone, password_hash, role, is_active')
        .eq('email', cleanData.email)
        .maybeSingle()
    );

    if (!dbUser) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    if (Number(dbUser.is_active) !== 1) {
      return res.status(403).json({
        success: false,
        message: 'Your account is currently suspended. Contact support.',
      });
    }

    // 2. Compare plain password against the stored bcrypt hash
    const passwordMatches = await bcrypt.compare(
      cleanData.password,
      dbUser.password_hash
    );

    if (!passwordMatches) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    // 3. If the user is a provider, load their provider profile too
    let providerProfile = null;
    if (dbUser.role === 'provider') {
      providerProfile = await execute(
        supabase
          .from('providers')
          .select('id, skills, service_area, verification_status, is_available')
          .eq('user_id', dbUser.id)
          .maybeSingle()
      );
    }

    // Never return password_hash to the client
    const user = {
      id: dbUser.id,
      full_name: dbUser.full_name,
      email: dbUser.email,
      phone: dbUser.phone,
      role: dbUser.role,
      provider: providerProfile,
    };

    const token = signAuthToken(user);

    return res.status(200).json({
      success: true,
      message: 'Signed in successfully.',
      token,
      user,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  register,
  login,
};
