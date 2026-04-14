import { SignIn } from "@clerk/nextjs";

export default function SignInPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#fbf8fb] px-4">
      <SignIn appearance={{ variables: { colorPrimary: "#873da6" } }} />
    </div>
  );
}
