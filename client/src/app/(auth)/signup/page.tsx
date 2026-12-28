import { SignUpForm } from "@/features/auth/signup-form";
import { Metadata } from "next";

export const metadata: Metadata = { title: "Sign up" };

export default function SignUpPage() {
  return <SignUpForm />;
}
