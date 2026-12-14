import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { useAuth } from "../auth.jsx";
import AuthForm, { Field } from "../components/AuthForm.jsx";

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [demoError, setDemoError] = useState("");

  async function demo(who) {
    setDemoError("");
    try {
      await login({ email: `${who}@demo.kothafinder.app`, password: "demo1234" });
      navigate(who === "owner" ? "/my-listings" : "/search");
    } catch {
      setDemoError("Demo accounts aren't set up right now.");
    }
  }

  return (
    <>
    <AuthForm title="Log in" submitLabel="Log in" onSubmit={login}
      footer={<>No account? <Link to="/signup" className="text-emerald-700 underline">Sign up</Link></>}>
      <Field label="Email" name="email" type="email" required autoComplete="email" />
      <Field label="Password" name="password" type="password" required autoComplete="current-password" />
    </AuthForm>
    <div className="mx-auto mt-4 max-w-sm rounded-lg border border-dashed border-stone-300 p-4 text-center text-sm">
      <p className="text-stone-600">Just looking around? Try a demo account:</p>
      <div className="mt-2 flex justify-center gap-2">
        <button onClick={() => demo("renter")} className="rounded-md border border-emerald-700 px-3 py-1.5 text-emerald-700 hover:bg-emerald-50">
          Demo renter
        </button>
        <button onClick={() => demo("owner")} className="rounded-md border border-emerald-700 px-3 py-1.5 text-emerald-700 hover:bg-emerald-50">
          Demo owner
        </button>
      </div>
      {demoError && <p className="mt-2 text-red-600">{demoError}</p>}
    </div>
    </>
  );
}
