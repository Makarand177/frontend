import { Toaster } from "sonner";
import "./globals.css";

const jakarta = { variable: "--font-jakarta", className: "" };

export const metadata = {
  title: "EKOS ERP",
  description: "EKOS ERP for manufacturing industries",
  icons: {
    icon: "/icon.svg",
    shortcut: "/icon.svg",
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${jakarta.variable} antialiased`}
      >
        {children}
        <Toaster
          position="top-right"
          richColors
          closeButton
          expand={false}
          duration={4000}
        />
      </body>
    </html>
  );
}
