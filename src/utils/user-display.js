export const AVATAR_PALETTE = ['#0EA5E9', '#8B5CF6', '#10B981', '#F59E0B', '#EC4899'];

export function getInitials(name) {
  const trimmed = name.trim();
  if (!trimmed) return '?';
  const parts = trimmed.split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return trimmed.slice(0, 2).toUpperCase();
}

export function pickAvatarColor(name, indexOverride) {
  const index = typeof indexOverride === 'number' ? indexOverride : name.trim().length;
  return AVATAR_PALETTE[index % AVATAR_PALETTE.length];
}
