import 'dotenv/config';
import http, { IncomingMessage, ServerResponse } from 'node:http';
import https from 'node:https';
import { URL } from 'node:url';

const DEFAULT_PORT = 3000;
const ALLOWED_METHODS = 'GET,POST,PUT,PATCH,DELETE,OPTIONS,HEAD';
const ALLOWED_ORIGINS = ['http://localhost:3000'];
const HOP_BY_HOP_HEADERS = new Set([
  'connection',
  'content-length',
  'host',
  'transfer-encoding',
  'upgrade',
  'accept-encoding',
]);

const isOriginAllowed = (origin: string | undefined): boolean => {
  if (!origin) {
    return false;
  }

  // Check exact matches first
  if (ALLOWED_ORIGINS.includes(origin)) {
    return true;
  }

  // Check wildcard patterns
  const patterns = ['*.app.github.dev', '*.will-warner.dev'];
  for (const pattern of patterns) {
    const regex = new RegExp(`^https?://${pattern.replace('*', '[a-z0-9-]+')}$`);
    if (regex.test(origin)) {
      return true;
    }
  }

  return false;
};

const setCorsHeaders = (req: IncomingMessage, res: ServerResponse): void => {
  const origin = req.headers.origin;
  const requestHeaders = req.headers['access-control-request-headers'];
  const allowHeaders =
    typeof requestHeaders === 'string'
      ? requestHeaders
      : Array.isArray(requestHeaders)
        ? requestHeaders.join(',')
        : '*';

  if (isOriginAllowed(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Methods', ALLOWED_METHODS);
    res.setHeader('Access-Control-Allow-Headers', allowHeaders);
    res.setHeader('Access-Control-Expose-Headers', '*');
  }
};

const sendJson = (res: ServerResponse, statusCode: number, payload: Record<string, string>): void => {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(payload));
};

// No longer accept arbitrary `url` query parameter. All incoming requests
// are forwarded to the Finnhub v1 API base, preserving the incoming path
// and query string.
const FINNHUB_BASE = 'https://finnhub.io';

const buildProxyHeaders = (
  headers: IncomingMessage['headers'],
  remoteAddress: string | undefined,
): Record<string, string> => {
  const filtered: Record<string, string> = {};

  Object.entries(headers).forEach(([key, value]) => {
    const lowerKey = key.toLowerCase();
    if (HOP_BY_HOP_HEADERS.has(lowerKey)) {
      return;
    }
    if (typeof value === 'string') {
      filtered[key] = value;
      return;
    }
    if (Array.isArray(value)) {
      filtered[key] = value.join(',');
    }
  });

  if (remoteAddress) {
    filtered['x-forwarded-for'] = remoteAddress;
  }

  // Inject Finnhub API token into all proxied requests. Prefer environment
  // variable `FINNHUB_API_KEY` or `apiKey`, otherwise fall back to literal 'apiKey'.
  const finnhubKey = process.env.FINNHUB_API_KEY;
  filtered['x-finnhub-token'] = finnhubKey;

  return filtered;
};

const applyResponseHeaders = (res: ServerResponse, upstreamHeaders: IncomingMessage['headers']): void => {
  Object.entries(upstreamHeaders).forEach(([key, value]) => {
    const lowerKey = key.toLowerCase();
    if (HOP_BY_HOP_HEADERS.has(lowerKey)) {
      return;
    }
    if (typeof value === 'string') {
      res.setHeader(key, value);
      return;
    }
    if (Array.isArray(value)) {
      res.setHeader(key, value);
    }
  });
};

const server = http.createServer(async (req, res) => {
  setCorsHeaders(req, res);

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  const requestUrl = req.url ?? '/';

  try {
    console.log(requestUrl);
    const target = new URL(requestUrl, FINNHUB_BASE);
    // console.log(url);
    // const target = new URL(`${FINNHUB_BASE}${url.pathname}${url.search}`);
    console.log(target);

    const client = target.protocol === 'https:' ? https : http;

    const proxyRequest = client.request(
      {
        protocol: target.protocol,
        hostname: target.hostname,
        port: target.port,
        method: req.method ?? 'GET',
        path: `${target.pathname}${target.search}`,
        headers: buildProxyHeaders(req.headers, req.socket.remoteAddress),
      },
      (proxyResponse) => {
        applyResponseHeaders(res, proxyResponse.headers);
        res.statusCode = proxyResponse.statusCode ?? 502;
        setCorsHeaders(req, res);
        proxyResponse.pipe(res);
      },
    );

    proxyRequest.on('error', (error: Error) => {
      sendJson(res, 502, { error: error.message });
    });

    req.pipe(proxyRequest);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Proxy request failed';
    sendJson(res, 502, { error: message });
  }
});

const port = typeof process.env.PORT === 'string' ? Number.parseInt(process.env.PORT, 10) : DEFAULT_PORT;

server.listen(port, () => {
  // eslint-disable-next-line no-console
  console.log(`CORS proxy listening on port ${port}`);
});
