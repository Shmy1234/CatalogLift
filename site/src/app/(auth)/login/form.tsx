import { Brand } from "@/components/brand";
import { Theme, Demo } from "@/components/ui/controls";
import { Scene } from "@/components/scenery";
import { products } from "@/components/scenery/products";
import { providers, siteKey } from "@/server/auth";
import { Login } from "./login";
import { notFound } from "next/navigation";
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ mode: string }>;
  searchParams: Promise<{ copy?: string; slow?: string }>;
}) {
  const { mode } = await params;
  if (!["sign-in", "sign-up"].includes(mode)) notFound();
  const { copy, slow } = await searchParams;
  return (
    <div className="wrap">
      <header>
        <Brand />
        <Theme />
      </header>
      <main className="hero auth">
        <div>
          <h1>{mode === "sign-in" ? "Sign in" : "Create account"}</h1>
          {slow && <p>Too many attempts. Try again in a minute.</p>}
          <Demo />
          <Login
            up={mode === "sign-up"}
            providers={Object.keys(providers)}
            siteKey={siteKey}
            copy={copy}
          />
        </div>
        <Scene items={products} still />
      </main>
    </div>
  );
}
