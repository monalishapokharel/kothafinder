import { Link, useSearchParams } from "react-router";
import { useAuth } from "../auth.jsx";
import AuthForm, { Field, inputCls } from "../components/AuthForm.jsx";

export default function Signup() {
  const { signup } = useAuth();
  const [params] = useSearchParams();
  const role = params.get("role") === "owner" ? "owner" : "renter";
  return (
    <AuthForm title="Create account" submitLabel="Sign up" onSubmit={signup}
      footer={<>Have an account? <Link to="/login" className="text-emerald-700 underline">Log in</Link></>}>
      <Field label="Name" name="name" required autoComplete="name" />
      <Field label="Email" name="email" type="email" required autoComplete="email" />
      <Field label="Phone (optional)" name="phone" type="tel" autoComplete="tel" />
      <Field label="Password" name="password" type="password" required minLength={8} maxLength={72} autoComplete="new-password" />
      <label className="block text-sm">
        <span className="mb-1 block font-medium text-stone-700">I am a</span>
        <select name="role" defaultValue={role} className={inputCls}>
          <option value="renter">Renter (looking for a room)</option>
          <option value="owner">Owner (listing a room)</option>
        </select>
      </label>
    </AuthForm>
  );
}
