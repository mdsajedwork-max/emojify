import { dev } from '$app/env';
import { error } from '@sveltejs/kit';

// The design-system showcase is for development only.
export const load = () => {
	if (!dev) error(404);
};
