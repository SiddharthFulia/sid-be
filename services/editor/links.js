// Signed links for tags that can't send the workspace key. A link opens one file.

import { signSteadyLink } from '../auth/vault.js';

// What a token is made for: "editor:<m|o|r>:<id>:<which>".
export const fileKey = (kind, id, which) => `editor:${kind}:${id}:${which}`;
export const fileLink = (kind, id, which) => `/api/editor/files/${kind}/${id}/${which}?t=${signSteadyLink(fileKey(kind, id, which))}`;
