// One connection for each thread that can read everything and write nothing. It opens with the first question.

import path from 'node:path';
import Database from 'better-sqlite3';

let db = null;
export const readonly = () => (db ??= new Database(path.join(process.cwd(), 'data', 'sid.db'), { readonly: true, fileMustExist: true }));
