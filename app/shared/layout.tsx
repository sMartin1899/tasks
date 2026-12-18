import { ThemeSwitcher } from "@/components/theme-switcher";

// Pages opened from a collection's sharing link. Visitors may not have an
// account, so there is no sign-in button or link into the app.
export default function SharedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-b-foreground/10">
        <div className="mx-auto w-full max-w-3xl min-h-16 flex justify-between items-center gap-3 px-5 py-3 text-sm">
          <span className="font-semibold">Shared notes</span>
          <ThemeSwitcher />
        </div>
      </header>
      <main className="mx-auto w-full max-w-3xl flex-1 px-5 py-10">
        {children}
      </main>
    </div>
  );
}
