import localFont from "next/font/local";
import "@/theme/tokens.css";
const display = localFont({
  src: "../../node_modules/@fontsource-variable/fraunces/files/fraunces-latin-wght-normal.woff2",
  variable: "--display",
  weight: "100 900",
});
const body = localFont({
  src: "../../node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2",
  variable: "--body",
  weight: "100 900",
});
const mono = localFont({
  src: "../../node_modules/@fontsource-variable/jetbrains-mono/files/jetbrains-mono-latin-wght-normal.woff2",
  variable: "--mono",
  weight: "100 800",
  preload: false,
});
export const metadata = {
  title: "CatalogLift · Search before the first click",
  description:
    "Compare product rankings and find weak listings in a simulated catalog.",
  icons: {
    icon: ["/brand/mark.svg", "/brand/16.png", "/brand/32.png"],
    apple: "/brand/180.png",
  },
  openGraph: { images: ["/brand/share.png"] },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={[display.variable, body.variable, mono.variable].join(" ")}
    >
      <body>
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{var d=document.documentElement;if(!matchMedia('(prefers-reduced-motion: reduce)').matches)d.classList.add('motion');if(localStorage.theme)d.dataset.theme=localStorage.theme}catch{}",
          }}
        />
        {children}
      </body>
    </html>
  );
}
