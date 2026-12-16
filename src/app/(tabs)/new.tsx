import { Redirect } from 'expo-router';

/** Placeholder for the raised add button in the middle of the tab bar (it opens /add itself); visiting it directly goes there too. */
export default function NewTab() {
  return <Redirect href="/add" />;
}
