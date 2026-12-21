Deno.serve(() => {
  return new Response(
    JSON.stringify({
      error: "WhatsApp confirmation webhook has been retired in favor of verified online payment and admin notifications.",
    }),
    {
      status: 410,
      headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
    }
  );
});
