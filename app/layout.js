import "./globals.css";

export const metadata = {
  title: "BMW Motorsport — Built to Dominate",
  description: "Precision engineering. Aerodynamic performance. Motorsport without compromise.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
