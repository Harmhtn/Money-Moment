import { subscribeDemo } from "@/lib/server/demo-store";

export const dynamic = "force-dynamic";

export function GET() {
  if (process.env.NODE_ENV === "production") {
    return new Response("Demo alleen lokaal", { status: 404 });
  }
  let unsubscribe = () => {};
  let timer: ReturnType<typeof setInterval> | undefined;
  const stream = new ReadableStream({
    start(controller) {
      const encoder = new TextEncoder();
      const send = (chunk: string) => {
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          unsubscribe();
          if (timer) clearInterval(timer);
        }
      };
      send("data: ready\n\n");
      unsubscribe = subscribeDemo(() => send("data: changed\n\n"));
      timer = setInterval(() => send(": ping\n\n"), 20000);
    },
    cancel() {
      unsubscribe();
      if (timer) clearInterval(timer);
    },
  });
  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
