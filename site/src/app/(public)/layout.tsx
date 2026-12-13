import { Brand } from "@/components/brand";
import { Theme } from "@/components/ui/controls";
export default function Public({ children }: { children: React.ReactNode }) {
  return (
    <div className="wrap">
      <header>
        <Brand />
        <nav>
          <Theme />
          <a href="/sign-in">Sign in</a>
        </nav>
      </header>
      <main>{children}</main>
      <footer>
        <span>CatalogLift · Simulated catalog</span>
        <nav>
          <a href="/ai">AI</a>
          <a href="/privacy">Privacy</a>
          <a href="/terms">Terms</a>
        </nav>
      </footer>
    </div>
  );
}
