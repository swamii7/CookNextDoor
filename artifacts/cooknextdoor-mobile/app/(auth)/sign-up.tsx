import { Redirect } from 'expo-router';

// Keep old signup links working. Only phone verification can create an account.
export default function SignUpScreen() {
  return <Redirect href="/sign-in" />;
}
