"use client";

import { signIn } from "next-auth/react";
import { OptIn } from "./OptIn";

/* SIGN IN to log on the site (GetTheApp.tsx). Google, then home: the front page sends an account
 * that has not joined on to /join, and a rower gets their page with LOG A ROW. */
export function SignInWord() {
  return (
    <OptIn size="m" onClick={() => signIn("google", { callbackUrl: "/" })}>
      Sign in
    </OptIn>
  );
}
