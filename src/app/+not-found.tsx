import { Redirect } from 'expo-router';

/** Unknown URLs (e.g. a hosted web preview opened at /index.html) go home. */
export default function NotFound() {
  return <Redirect href="/" />;
}
