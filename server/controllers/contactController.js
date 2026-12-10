const { supabase, execute } = require('../config/db');

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validateContactInput(body) {
  const input = body && typeof body === 'object' ? body : {};
  const name = typeof input.name === 'string' ? input.name.trim() : '';
  const email = typeof input.email === 'string' ? input.email.trim() : '';
  const subject = typeof input.subject === 'string' ? input.subject.trim() : '';
  const message = typeof input.message === 'string' ? input.message.trim() : '';
  const errors = {};

  if (!name) errors.name = 'Enter your name.';
  else if (name.length > 120) errors.name = 'Name must be 120 characters or fewer.';

  if (!email) errors.email = 'Enter your email address.';
  else if (email.length > 191 || !EMAIL_PATTERN.test(email)) {
    errors.email = 'Enter a valid email address.';
  }

  if (!subject) errors.subject = 'Enter a subject.';
  else if (subject.length > 180) {
    errors.subject = 'Subject must be 180 characters or fewer.';
  }

  if (!message) errors.message = 'Enter a message.';
  else if (message.length > 5000) {
    errors.message = 'Message must be 5000 characters or fewer.';
  }

  return {
    errors,
    cleanData: { name, email, subject, message },
  };
}

async function createContactMessage(req, res, next) {
  const { errors, cleanData } = validateContactInput(req.body);
  if (Object.keys(errors).length > 0) {
    return res.status(400).json({
      success: false,
      message: 'Please check the highlighted fields.',
      errors,
    });
  }

  try {
    await execute(
      supabase.from('contact_messages').insert({
        name: cleanData.name,
        email: cleanData.email,
        subject: cleanData.subject,
        message: cleanData.message,
      })
    );

    return res.status(201).json({
      success: true,
      message: 'Thanks for reaching out. Your message has been received.',
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = { createContactMessage };
