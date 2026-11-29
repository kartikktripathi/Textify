const MS_PER_DAY = 86400000;

/**
 * Formats an ISO timestamp for conversation list previews (e.g., "10:42 AM", "Yesterday", "Nov 25").
 */
export function formatConversationTime(isoString) {
  if (!isoString) return '';
  const date = new Date(isoString);
  const now = new Date();

  const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const dateMidnight = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const diffDays = Math.floor((todayMidnight - dateMidnight) / MS_PER_DAY);

  if (diffDays === 0) {
    return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  }
  if (diffDays === 1) {
    return 'Yesterday';
  }
  return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

/**
 * Formats an ISO timestamp for individual message bubbles (e.g., "10:42 AM").
 */
export function formatMessageTime(isoString) {
  if (!isoString) return '';
  return new Date(isoString).toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  });
}
