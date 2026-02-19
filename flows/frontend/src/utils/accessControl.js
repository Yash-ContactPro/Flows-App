// accessControl.js
export const normalizeRole = (role = "") =>
  role.trim().toLowerCase();

export const hasAnyRole = (user, allowedRoles = []) => {
  if (!user?.role) return false;
  return allowedRoles.includes(normalizeRole(user.role));
};
