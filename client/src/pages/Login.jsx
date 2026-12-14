import { Link } from "react-router";
import { useAuth } from "../auth.jsx";
import AuthForm, { Field } from "../components/AuthForm.jsx";

export default function Login() {
  const { login } = useAuth();
  return (
    <AuthForm title="Log in" submitLabel="Log in" onSubmit={login}
      footer={<>No account? <Link to="/signup" className="text-emerald-700 underline">Sign up</Link></>}>
      <Field label="Email" name="email" type="email" required autoComplete="email" />
      <Field label="Password" name="password" type="password" required autoComplete="current-password" />
    </AuthForm>
  );
}
