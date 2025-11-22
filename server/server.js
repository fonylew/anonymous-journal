/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

require('dotenv').config();
const express = require('express');
const fs = require('fs');
const axios = require('axios');
const https = require('https');
const path = require('path');
const WebSocket = require('ws');
const { URLSearchParams, URL } = require('url');
const rateLimit = require('express-rate-limit');

const app = express();
const port = process.env.PORT || 3000;
const externalApiBaseUrl = 'https://generativelanguage.googleapis.com';
const externalWsBaseUrl = 'wss://generativelanguage.googleapis.com';
// Support either API key env-var variant
const apiKey = process.env.GEMINI_API_KEY || process.env.API_KEY;

const { PubSub } = require('@google-cloud/pubsub');
const pubSubClient = new PubSub();
const TOPIC_NAME = 'projects/test-codelab-467104/topics/journal-entries'; // Check project ID!

const staticPath = path.join(__dirname, 'dist');
const publicPath = path.join(__dirname, 'public');

if (!apiKey) {
    console.error("Warning: GEMINI_API_KEY or API_KEY environment variable is not set! Proxy functionality will be disabled.");
} else {
    console.log("API KEY FOUND");
}

// Limit body size to 50mb
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));
app.set('trust proxy', 1);

// Rate limiter
const proxyLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 100,
    message: 'Too many requests from this IP, please try again after 15 minutes',
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req, res, next, options) => {
        console.warn(`Rate limit exceeded for IP: ${req.ip}. Path: ${req.path}`);
        res.status(options.statusCode).send(options.message);
    }
});

function log(severity, message, context = {}) {
    console.log(JSON.stringify({ severity, message, ...context }));
}

app.post('/api/process-and-publish', async (req, res) => {
    const traceId = req.headers['x-cloud-trace-context'];

    try {
        // 1. Receive the Pre-Calculated Payload from Frontend
        const payload = req.body;

        log('INFO', 'Received payload to publish', { traceId });

        // Basic Validation
        if (!payload.journal || !payload.mood_rating) {
            log('WARNING', 'Payload missing required fields', { traceId });
            return res.status(400).json({ error: 'Invalid payload structure' });
        }

        // 2. Prepare for Pub/Sub
        const dataBuffer = Buffer.from(JSON.stringify(payload));

        // 3. Publish (With Await to ensure data integrity)
        log('INFO', `Publishing to ${TOPIC_NAME}...`, { traceId });
        
        const messageId = await pubSubClient
            .topic(TOPIC_NAME)
            .publishMessage({ data: dataBuffer });

        log('INFO', `✅ Successfully published message: ${messageId}`, { traceId });

        // 4. Respond to Frontend
        return res.json({ success: true, messageId });

    } catch (error) {
        log('ERROR', 'Failed to publish to Pub/Sub', { 
            traceId, 
            error: error.message,
            stack: error.stack 
        });
        
        return res.status(500).json({ 
            error: 'Internal Server Error', 
            details: error.message 
        });
    }
});

app.post('/api/process-and-publish', async (req, res) => {
    const traceId = req.headers['x-cloud-trace-context'];
    
    try {
        const { journal, mood_rating, ai_response_text } = req.body;

        if (!journal) return res.status(400).json({ error: 'No journal text' });

        log('INFO', 'Received save request from Frontend', { traceId });
        

        // 2. Prepare Payload
        const pubSubPayload = {
            timestamp: new Date().toISOString(),
            mood_rating: parseInt(mood_rating),
            journal: journal,
            response: ai_response_text || "",
            chief_complaints: chief_complaints
        };

        // 3. Publish to Pub/Sub (Server-side works fine!)
        const dataBuffer = Buffer.from(JSON.stringify(pubSubPayload));
        const messageId = await pubSubClient
            .topic(TOPIC_NAME)
            .publishMessage({ data: dataBuffer });

        log('INFO', `Published to Pub/Sub: ${messageId}`, { traceId });

        return res.json({ success: true, messageId });

    } catch (error) {
        log('ERROR', 'Server failed to publish', { error: error.message });
        return res.status(500).json({ error: error.message });
    }
});

app.use('/api-proxy', proxyLimiter);

// -----------------------------------------------------------------------
// Existing Generic Proxy Logic (Kept for other app features)
// -----------------------------------------------------------------------
app.use('/api-proxy', async (req, res, next) => {
    // If upgrade request, pass to WebSocket handler
    if (req.headers.upgrade && req.headers.upgrade.toLowerCase() === 'websocket') {
        return next();
    }

    // CORS Preflight
    if (req.method === 'OPTIONS') {
        res.setHeader('Access-Control-Allow-Origin', '*');
        res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Goog-Api-Key');
        return res.sendStatus(200);
    }

    try {
        const targetPath = req.url.startsWith('/') ? req.url.substring(1) : req.url;
        const apiUrl = `${externalApiBaseUrl}/${targetPath}`;
        
        // Prepare headers
        const outgoingHeaders = {};
        for (const header in req.headers) {
            if (!['host', 'connection', 'content-length', 'upgrade'].includes(header.toLowerCase())) {
                outgoingHeaders[header] = req.headers[header];
            }
        }
        outgoingHeaders['X-Goog-Api-Key'] = apiKey;

        const axiosConfig = {
            method: req.method,
            url: apiUrl,
            headers: outgoingHeaders,
            responseType: 'stream', // Keep streaming for generic proxy
            validateStatus: () => true,
        };

        if (['POST', 'PUT', 'PATCH'].includes(req.method.toUpperCase())) {
            axiosConfig.data = req.body;
        }

        const apiResponse = await axios(axiosConfig);

        // Pass headers and status
        for (const header in apiResponse.headers) {
            res.setHeader(header, apiResponse.headers[header]);
        }
        res.status(apiResponse.status);

        // Pipe stream
        apiResponse.data.pipe(res);

    } catch (error) {
        console.error('Proxy error:', error.message);
        if (!res.headersSent) res.status(500).json({ error: 'Proxy Error' });
    }
});

// -----------------------------------------------------------------------
// Static File Serving & WebSockets (Unchanged)
// -----------------------------------------------------------------------

const webSocketInterceptorScriptTag = `<script src="/public/websocket-interceptor.js" defer></script>`;
const serviceWorkerRegistrationScript = `
<script>
if ('serviceWorker' in navigator) {
  window.addEventListener('load' , () => {
    navigator.serviceWorker.register('./service-worker.js').catch(err => console.error(err));
  });
}
</script>
`;

app.get('/', (req, res) => {
    const placeholderPath = path.join(publicPath, 'placeholder.html');
    const indexPath = path.join(staticPath, 'index.html');

    fs.readFile(indexPath, 'utf8', (err, indexHtmlData) => {
        if (err) return res.sendFile(placeholderPath);
        if (!apiKey) return res.sendFile(indexPath);

        let injectedHtml = indexHtmlData;
        if (injectedHtml.includes('<head>')) {
            injectedHtml = injectedHtml.replace('<head>', `<head>${webSocketInterceptorScriptTag}${serviceWorkerRegistrationScript}`);
        } else {
            injectedHtml = `${webSocketInterceptorScriptTag}${serviceWorkerRegistrationScript}${indexHtmlData}`;
        }
        res.send(injectedHtml);
    });
});

app.get('/service-worker.js', (req, res) => res.sendFile(path.join(publicPath, 'service-worker.js')));
app.use('/public', express.static(publicPath));
app.use(express.static(staticPath));

const server = app.listen(port, () => {
    console.log(`Server listening on port ${port}`);
});

// WebSocket Proxy Logic
const wss = new WebSocket.Server({ noServer: true });

server.on('upgrade', (request, socket, head) => {
    const requestUrl = new URL(request.url, `http://${request.headers.host}`);
    if (requestUrl.pathname.startsWith('/api-proxy/')) {
        if (!apiKey) {
            socket.destroy();
            return;
        }
        wss.handleUpgrade(request, socket, head, (clientWs) => {
            const targetPathSegment = requestUrl.pathname.substring('/api-proxy'.length);
            const clientQuery = new URLSearchParams(requestUrl.search);
            clientQuery.set('key', apiKey);
            const targetGeminiWsUrl = `${externalWsBaseUrl}${targetPathSegment}?${clientQuery.toString()}`;
            
            const geminiWs = new WebSocket(targetGeminiWsUrl);
            
            // Simple piping
            geminiWs.on('open', () => {
                clientWs.on('message', msg => geminiWs.send(msg));
            });
            geminiWs.on('message', msg => clientWs.send(msg));
            geminiWs.on('close', () => clientWs.close());
            clientWs.on('close', () => geminiWs.close());
            geminiWs.on('error', () => clientWs.close());
            clientWs.on('error', () => geminiWs.close());
        });
    } else {
        socket.destroy();
    }
});