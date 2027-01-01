// The second key of the settings, as the page gets it: with the password once more.
export async function careKey(at, owner, password) {
  const res = await fetch(`${at}/api/admin/care/open`, { method: 'POST', headers: { ...owner, 'content-type': 'application/json' }, body: JSON.stringify({ password }) });
  return (await res.json()).data.key;
}
