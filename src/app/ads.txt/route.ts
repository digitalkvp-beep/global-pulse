export async function GET() {
  const pubId =
    process.env.NEXT_PUBLIC_ADSENSE_CLIENT_ID || "ca-pub-1103646488342011";
  const numericId = pubId.replace(/^ca-/, "").trim();

  if (!numericId) {
    return new Response(
      "# Set NEXT_PUBLIC_ADSENSE_CLIENT_ID (e.g. ca-pub-1234567890123456) to enable ads.txt\n",
      {
        headers: {
          "Content-Type": "text/plain; charset=utf-8",
          "Cache-Control": "public, max-age=3600",
        },
      }
    );
  }

  return new Response(
    `google.com, ${numericId}, DIRECT, f08c47fec0942fa0\n`,
    {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "public, max-age=3600",
      },
    }
  );
}
