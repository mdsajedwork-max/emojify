import { loadCategory } from '#lib/server/category.js';

export const load = ({ url, setHeaders }) => loadCategory('anime', url, setHeaders);
