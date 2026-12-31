// What of other people's things leaves this server without the vault.

/**
 * A list of what people made is for the vault. Everybody else gets it empty, in the
 * same shape, and not a 401: the page would ask every visitor for the password.
 */
export function listFor(req, list) {
  if (req.vault) return list;
  const none = { ...list, items: [] };
  for (const sum of ['total', 'count']) if (sum in none) none[sum] = 0;
  if ('pages' in none) none.pages = 1;
  return none;
}
