"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { createClient, type Session } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const auth = typeof window !== "undefined" && url && key?.startsWith("sb_publishable_")
  ? createClient(url, key, { auth: { flowType: "pkce" } }).auth : null;

const titles = { login:"Welcome back", register:"Create account", recover:"Recover access", reset:"Choose a password", account:"Your workspace" };
const roles = { client:"Client", advocate:"Advocate", firm:"Law firm", admin:"Administrator" };
type Mode = keyof typeof titles;
type AccountData = {
  profile: { display_name:string; kind:keyof typeof roles; status:string } | null;
  dashboard: keyof typeof roles | "pending" | "suspended" | "onboarding";
};

async function profile(session: Session, data?: FormData): Promise<AccountData> {
  const response = await fetch("/api/me", {
    method: data ? "POST" : "GET", cache: "no-store",
    headers: { Authorization: "Bearer " + session.access_token, "Content-Type":"application/json" },
    body: data ? JSON.stringify(Object.fromEntries(data)) : undefined
  });
  if (!response.ok) throw new Error(response.status === 409 ? "Already registered. Reload to continue." :
    "Could not load the profile. Check your sign-in and API connection.");
  return response.json();
}

export default function Account({mode}: {mode: Mode}) {
  const [account,setAccount] = useState<AccountData | null>(null);
  const [notice,setNotice] = useState("");
  const [ready,setReady] = useState(false);
  const [busy,setBusy] = useState(false);
  const [signed,setSigned] = useState(false);
  const [callbackError] = useState(() => {
    if (typeof window === "undefined" || (mode !== "account" && mode !== "reset")) return "";
    const current = new URL(window.location.href);
    const fragment = new URLSearchParams(current.hash.slice(1));
    const error = current.searchParams.get("error") || fragment.get("error");
    if (!error) return "";
    if (mode === "reset") return "This recovery link failed. Request a new link from the sign-in page.";
    if (error === "access_denied") return "Sign-in was cancelled or access was denied. Please try again.";
    const reason = current.searchParams.get("error_description") || fragment.get("error_description");
    if (reason?.startsWith("Unable to exchange external code")) {
      return "Google sign-in failed while connecting to Google. Try email sign-in or ask the site administrator to check the Google OAuth settings.";
    }
    return "Sign-in failed. Start again from the sign-in page or request a new confirmation link.";
  });

  useEffect(() => {
    let live = true;
    if (callbackError) {
      window.history.replaceState(window.history.state, "", window.location.pathname);
      setNotice(callbackError);
      return;
    }
    if (!auth) { setNotice("Account service is not configured. Connect Supabase to continue."); return; }
    const provider = auth;
    const {data:{subscription}} = provider.onAuthStateChange(event => {
      if (event === "SIGNED_OUT") { setAccount(null); setSigned(false); }
    });
    async function init() {
      const {data:{session}, error} = await provider.getSession();
      if (!live) return;
      if (error) throw error;
      setSigned(!!session);
      if (mode === "account" || mode === "reset") {
        if (!session) throw new Error("No active session. Sign in or request a new link in this browser.");
        if (mode === "account") {
          const result = await profile(session);
          if (live) setAccount(result);
        }
      } else if (session) { location.replace("/account"); return; }
      if (live) setReady(true);
    }
    init().catch(e => { if (live) setNotice(e.message); });
    return () => { live = false; subscription.unsubscribe(); };
  }, [mode, callbackError]);

  async function run(action: () => Promise<void>) {
    setBusy(true); setNotice("");
    try { await action(); }
    catch (e) { setNotice(e instanceof Error ? e.message : "Please try again."); }
    finally { setBusy(false); }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!auth) return;
    const provider = auth;
    const data = new FormData(event.currentTarget);
    const email = String(data.get("email") || "").trim();
    const password = String(data.get("password") || "");
    void run(async () => {
      if (mode === "account") {
        const {data:{session}} = await provider.getSession();
        if (!session) throw new Error("Please sign in again.");
        setAccount(await profile(session, data));
        return;
      }
      if (mode === "recover") {
        const {error} = await provider.resetPasswordForEmail(email, {redirectTo:location.origin + "/reset"});
        if (error) throw error;
        setNotice("If the account exists, open the recovery email in this browser.");
        return;
      }
      if ((mode === "register" || mode === "reset") && password !== data.get("confirm")) {
        throw new Error("Passwords do not match.");
      }
      if (mode === "reset") {
        const {error} = await provider.updateUser({password});
        if (error) throw error;
        location.replace("/account"); return;
      }
      const result = mode === "login" ? await provider.signInWithPassword({email,password}) :
        await provider.signUp({email,password,options:{emailRedirectTo:location.origin + "/account"}});
      if (result.error) throw result.error;
      if (result.data.session) location.replace("/account");
      else setNotice("Check your inbox and open the confirmation link in this browser.");
    });
  }

  const google = mode === "login" || mode === "register";
  return <section className="panel">
    <small>Vakil Setu · Account</small><h2>{titles[mode]}</h2>
    {notice && <p role="status">{notice}</p>}
    {!ready && !notice && <p>Connecting…</p>}
    {ready && google && <button className="outline" disabled={busy} onClick={() => run(async () => {
      const {error} = await auth!.signInWithOAuth({provider:"google",options:{redirectTo:location.origin + "/account"}});
      if (error) throw error;
    })}>Continue with Google</button>}
    {ready && mode !== "account" && <form onSubmit={submit}>
      {mode !== "reset" && <label>Email<input name="email" type="email" autoComplete="email" required /></label>}
      {mode !== "recover" && <label>Password<input name="password" type="password" minLength={mode === "login" ? 1 : 12}
        autoComplete={mode === "login" ? "current-password" : "new-password"} required /></label>}
      {(mode === "register" || mode === "reset") && <label>Confirm password<input name="confirm" type="password" autoComplete="new-password" required /></label>}
      <button disabled={busy}>{{login:"Sign in",register:"Register",recover:"Send recovery link",reset:"Save password"}[mode]}</button>
    </form>}
    {signed && account?.dashboard === "onboarding" && <form onSubmit={submit}>
      <label>Full name<input required name="display_name" minLength={2} maxLength={100} autoComplete="name" /></label>
      <label>Account type<select name="kind" required defaultValue=""><option disabled value="">Select a role</option>
        <option value="client">Client</option><option value="advocate">Advocate</option><option value="firm">Law firm</option></select></label>
      <p>Choose carefully. Professional accounts need review. You cannot change this selection yourself.</p>
      <button disabled={busy}>Save profile</button></form>}
    {signed && account?.profile && <div><h3>{account.profile.display_name}</h3>
      <p>{roles[account.profile.kind]} · {account.profile.status}</p>
      <p>{account.dashboard === "pending" ? "Professional access awaits verification." :
          account.dashboard === "suspended" ? "Access is suspended." : "Account ready. Case tools are still in the local workspace."}</p></div>}
    {signed ? <button disabled={busy} onClick={() => run(async () => {
      const {error} = await auth!.signOut({scope:"local"});
      if (error) throw error;
      location.replace("/login");
    })}>Sign out</button> : mode === "login" ? <Link href="/recover">Forgot password?</Link> : <Link href="/login">Back to sign in</Link>}
  </section>;
}
