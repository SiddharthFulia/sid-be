import { createHash } from 'crypto';

export const keyHash = (key) => createHash('sha256').update(`rooms:${key}`).digest('hex');
export const chars = async () => [];
export const saveChar = async () => [];
export const dropChar = async () => [];
export const forgetChars = async () => [];
export const saveMatch = () => {};
export const openStore = () => {};
export const closeStore = async () => {};
