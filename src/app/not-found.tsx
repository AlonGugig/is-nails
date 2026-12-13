// Fallback for URLs outside a locale (rare — the proxy adds a locale prefix to almost everything).
export default function GlobalNotFound() {
  return (
    <html lang="he" dir="rtl">
      <body style={{ fontFamily: "sans-serif", textAlign: "center", padding: "4rem" }}>
        <h1>404</h1>
        <p>
          <a href="/he">חזרה לדף הבית</a> · <a href="/en">Home</a>
        </p>
      </body>
    </html>
  );
}
