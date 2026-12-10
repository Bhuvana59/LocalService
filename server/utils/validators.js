/**
 * Simple, reusable validation helpers for incoming request bodies.
 */

function isValidEmail(email) {
  return typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

function isValidPhone(phone) {
  if (typeof phone !== 'string') return false;
  const digits = phone.replace(/\D/g, '');
  return digits.length >= 10 && digits.length <= 15;
}

function validateRegisterInput(body) {
  const errors = {};
  const fullName = typeof body.full_name === 'string' ? body.full_name.trim() : '';
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const phone = typeof body.phone === 'string' ? body.phone.trim() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  const role = typeof body.role === 'string' ? body.role.trim().toLowerCase() : 'customer';
  const skills = typeof body.skills === 'string' ? body.skills.trim() : '';
  const serviceArea = typeof body.service_area === 'string' ? body.service_area.trim() : '';

  if (fullName.length < 2) {
    errors.full_name = 'Full name must be at least 2 characters.';
  }
  if (!isValidEmail(email)) {
    errors.email = 'Please provide a valid email address.';
  }
  if (!isValidPhone(phone)) {
    errors.phone = 'Please provide a valid phone number (at least 10 digits).';
  }
  if (password.length < 8) {
    errors.password = 'Password must be at least 8 characters.';
  }
  // Public registration only allows customer or provider (never admin)
  if (!['customer', 'provider'].includes(role)) {
    errors.role = 'Role must be either customer or provider.';
  }

  if (role === 'provider') {
    if (skills.length < 2) {
      errors.skills = 'Please list at least one trade skill.';
    }
    if (serviceArea.length < 2) {
      errors.service_area = 'Please enter your city or service area.';
    }
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    cleanData: {
      full_name: fullName,
      email,
      phone,
      password,
      role,
      skills,
      service_area: serviceArea,
    },
  };
}

function validateLoginInput(body) {
  const errors = {};
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';

  if (!isValidEmail(email)) {
    errors.email = 'Please provide a valid email address.';
  }
  if (password.length < 6) {
    errors.password = 'Password must be at least 6 characters.';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    cleanData: { email, password },
  };
}

module.exports = {
  validateRegisterInput,
  validateLoginInput,
};
