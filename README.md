# Backblaze B2 MCP server

Vercel-hosted MCP server with Backblaze B2 S3-compatible tools: list buckets, list files, upload, download UTF-8, delete objects, create buckets.

Set Vercel encrypted/sensitive environment variables:
- B2_KEY_ID (Backblaze keyID)
- B2_APPLICATION_KEY (secret applicationKey)
- B2_REGION (example us-west-004)
- B2_ENDPOINT (matching endpoint, example https://s3.us-west-004.backblazeb2.com)
- MCP_ACCESS_TOKEN (long random secret)

Keep credentials out of Git. Restrict the Backblaze application key to the intended bucket and required permissions.

MCP endpoint after deployment: https://YOUR-VERCEL-DOMAIN/mcp
Use Streamable HTTP and Authorization: Bearer YOUR_MCP_ACCESS_TOKEN. If ChatGPT's custom MCP UI cannot supply auth headers, an authenticated proxy/client will be needed; do not remove endpoint authentication.
