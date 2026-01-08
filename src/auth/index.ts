// Authentication provider factory
import { AuthProvider } from './types';
import { BasicAuthProvider } from './basic-provider';
import { Auth0Provider } from './auth0-provider';

export function getAuthProvider(): AuthProvider {
  const provider = process.env.AUTH_PROVIDER || 'basic';

  switch (provider) {
    case 'auth0':
      return new Auth0Provider();
    case 'basic':
    default:
      return new BasicAuthProvider();
  }
}

export { BasicAuthProvider } from './basic-provider';
export { Auth0Provider } from './auth0-provider';
export * from './types';
