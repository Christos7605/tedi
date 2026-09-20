import { SetMetadata } from '@nestjs/common';

// Key to be associated with the public role
export const IS_PUBLIC_KEY = 'isPublic';

// Set the key to true to enable visitors to browse and search for events without a token
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);