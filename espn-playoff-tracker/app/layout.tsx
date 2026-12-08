import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ESPN Playoff Race",
  description: "Live playoff race tracker for ESPN Fantasy Football league 272480."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
