import { getUserConsents, updateUserProfile } from '../repositories/userRepo.js';

export function getProfile(req, res) {
  res.status(200).json({
    success: true,
    data: {
      user: req.user,
      consents: getUserConsents(req.user.id),
    },
  });
}

export function updateProfile(req, res) {
  const updated = updateUserProfile(req.user.id, req.validatedBody);
  res.status(200).json({
    success: true,
    data: {
      user: updated,
    },
  });
}
