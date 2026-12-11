/**
 * Displays temporary toast notifications.
 */
export function showToast(message, type = 'info', durationMs = 3400) {
  const container = document.getElementById('toastContainer');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = `toast toast--${type}`;
  toast.textContent = message;

  container.appendChild(toast);

  window.setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transition = 'opacity 180ms ease';
    window.setTimeout(() => toast.remove(), 200);
  }, durationMs);
}
