export async function GET() {
  return new Response(
    "google-site-verification: googlef3998abc344291da.html",
    {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "public, max-age=3600",
      },
    }
  );
}
