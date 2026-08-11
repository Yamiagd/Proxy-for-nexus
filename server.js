const express = require('express');
const { createProxyMiddleware } = require('http-proxy-middleware');
const cors = require('cors');
const app = express();

app.use(cors());
app.use(express.static('public'));

// Proxy endpoint – forwards any URL and rewrites content
app.use('/proxy', (req, res, next) => {
  const target = req.query.url;
  if (!target) {
    return res.status(400).send('Missing ?url= parameter');
  }

  // Create a proxy middleware for this request
  const proxy = createProxyMiddleware({
    target: target,
    changeOrigin: true,
    pathRewrite: (path, req) => {
      // Remove the /proxy?url=... part from the path
      return req.originalUrl.replace(/^\/proxy\?url=[^&]*&?/, '');
    },
    onProxyReq: (proxyReq, req, res) => {
      // Forward cookies if present
      if (req.headers['cookie']) {
        proxyReq.setHeader('Cookie', req.headers['cookie']);
      }
    },
    onProxyRes: (proxyRes, req, res) => {
      // Collect response body and rewrite absolute links
      let body = [];
      proxyRes.on('data', chunk => body.push(chunk));
      proxyRes.on('end', () => {
        let content = Buffer.concat(body).toString('utf8');
        // Replace absolute links of the target domain with empty string
        // (so relative paths are used, but this is simplistic)
        const targetBase = new URL(target).origin;
        content = content.replace(new RegExp(targetBase, 'g'), '');
        res.send(content);
      });
    },
    selfHandleResponse: true,
  });

  proxy(req, res, next);
});

const PORT = process.env.PORT || 8080;
app.listen(PORT, () => {
  console.log(`Proxy running on port ${PORT}`);
});
