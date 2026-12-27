/*
 * Where the pictures, models and light of the places are. On the website each has a name that
 * changes with what is in it, so that browsers can keep it without asking again: `lastingNames` in
 * vite.config.ts gives those names, and lists them here. Everywhere else they are called as in public/.
 */
declare const __FILES__: Record<string, string> | undefined;
const lasting = typeof __FILES__ === 'undefined' ? {} : __FILES__;

/** The address of a file in public/, such as `room/desk.webp`. */
export const file = (name: string): string => `${import.meta.env.BASE_URL}${lasting[name] ?? name}`;
