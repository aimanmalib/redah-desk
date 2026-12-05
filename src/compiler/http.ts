export function publicRequest(request: Request) {
  return request.headers.has("cf-connecting-ip");
}

export function apiError(message: string, status: number) {
  return Response.json({ error: message }, { status });
}

export function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}
