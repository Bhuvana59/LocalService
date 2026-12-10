const bcrypt = require('bcrypt');
const { supabase, execute } = require('../config/db');

async function getProfile(userId) {
  const user = await execute(
    supabase
      .from('users')
      .select('id, full_name, email, phone, photo_path')
      .eq('id', userId)
      .maybeSingle()
  );
  if (!user) return null;

  const provider = await execute(
    supabase
      .from('providers')
      .select('skills, service_area, bio, languages, verification_status')
      .eq('user_id', userId)
      .maybeSingle()
  );
  return provider ? { ...user, ...provider } : null;
}

async function getMyProfile(req, res, next) {
  try {
    const profile = await getProfile(req.user.id);
    if (!profile) {
      return res.status(404).json({
        success: false,
        message: 'Provider profile not found.',
      });
    }

    const { skills, service_area, bio, languages, verification_status, ...user } = profile;
    return res.json({
      success: true,
      user,
      provider: { skills, service_area, bio, languages, verification_status },
    });
  } catch (err) {
    return next(err);
  }
}

async function updateMyProfile(req, res, next) {
  const body = req.body || {};
  const fullName = typeof body.full_name === 'string' ? body.full_name.trim() : '';
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const phone = typeof body.phone === 'string' ? body.phone.trim() : '';
  const bio = typeof body.bio === 'string' ? body.bio.trim() : '';
  const languages = typeof body.languages === 'string' ? body.languages.trim() : '';
  const serviceArea = typeof body.service_area === 'string' ? body.service_area.trim() : '';
  const phoneDigits = phone.replace(/\D/g, '');

  const errors = {};
  if (fullName.length < 2 || fullName.length > 120) {
    errors.full_name = 'Full name must be between 2 and 120 characters.';
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 191) {
    errors.email = 'Please enter a valid email address.';
  }
  if (phone.length > 25 || phoneDigits.length < 10 || phoneDigits.length > 15) {
    errors.phone = 'Please provide a valid phone number (10 to 15 digits).';
  }
  if (bio.length > 2000) {
    errors.bio = 'Bio must be 2000 characters or fewer.';
  }
  if (languages.length > 255) {
    errors.languages = 'Languages must be 255 characters or fewer.';
  }
  if (serviceArea.length > 255) {
    errors.service_area = 'Service area must be 255 characters or fewer.';
  }
  if (Object.keys(errors).length > 0) {
    return res.status(400).json({
      success: false,
      message: 'Please fix the highlighted profile fields.',
      errors,
    });
  }

  try {
    const existingProvider = await execute(
      supabase.from('providers').select('id').eq('user_id', req.user.id).maybeSingle()
    );
    if (!existingProvider) {
      return res.status(404).json({
        success: false,
        message: 'Provider profile not found.',
      });
    }

    await execute(
      supabase.rpc('localfix_update_provider_account', {
        p_user_id: req.user.id,
        p_full_name: fullName,
        p_email: email,
        p_phone: phone,
        p_bio: bio || null,
        p_languages: languages,
        p_service_area: serviceArea,
      })
    );

    const profile = await getProfile(req.user.id);
    const {
      skills,
      service_area,
      bio: savedBio,
      languages: savedLanguages,
      verification_status,
      ...user
    } = profile;
    return res.json({
      success: true,
      message: 'Provider profile updated successfully.',
      user,
      provider: {
        skills,
        service_area,
        bio: savedBio,
        languages: savedLanguages,
        verification_status,
      },
    });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({
        success: false,
        message: 'An account with this email already exists.',
      });
    }
    return next(err);
  }
}

async function changeMyPassword(req, res, next) {
  const { currentPassword, newPassword } = req.body || {};
  if (
    typeof currentPassword !== 'string' ||
    !currentPassword ||
    typeof newPassword !== 'string' ||
    newPassword.length < 8 ||
    Buffer.byteLength(newPassword, 'utf8') > 72
  ) {
    return res.status(400).json({
      success: false,
      message: 'Enter your current password and a new password of 8 to 72 characters.',
    });
  }

  try {
    const user = await execute(
      supabase.from('users').select('password_hash').eq('id', req.user.id).maybeSingle()
    );
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User account not found.',
      });
    }

    const matches = await bcrypt.compare(currentPassword, user.password_hash);
    if (!matches) {
      return res.status(400).json({
        success: false,
        message: 'Current password is incorrect.',
      });
    }

    const passwordHash = await bcrypt.hash(newPassword, 10);
    await execute(
      supabase.from('users').update({ password_hash: passwordHash }).eq('id', req.user.id)
    );

    return res.json({
      success: true,
      message: 'Password changed successfully.',
    });
  } catch (err) {
    return next(err);
  }
}

async function uploadMyPhoto(req, res, next) {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'Please select a profile photo to upload.',
      });
    }

    const photoPath = `uploads/${req.file.filename}`;
    const updatedUser = await execute(
      supabase
        .from('users')
        .update({ photo_path: photoPath })
        .eq('id', req.user.id)
        .select('id')
        .maybeSingle()
    );
    if (!updatedUser) {
      return res.status(404).json({
        success: false,
        message: 'User account not found.',
      });
    }

    return res.json({
      success: true,
      message: 'Profile photo updated successfully.',
      photo_path: photoPath,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getMyProfile,
  updateMyProfile,
  changeMyPassword,
  uploadMyPhoto,
};
