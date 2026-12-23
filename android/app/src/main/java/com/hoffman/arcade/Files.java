package com.hoffman.arcade;

import android.content.res.AssetManager;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

/** Answers the page's requests from the game's files (Updates.java). Anything for another address gets a 404, so nothing leaves the tablet. */
final class Files {

    static final String HOST = "appassets.androidplatform.net";   // reserved by Google for exactly this
    private static final String SPEECH = "<script src=\"/__speech.js\"></script>";

    private final AssetManager assets;
    private final Updates updates;

    Files(AssetManager assets, Updates updates) {
        this.assets = assets;
        this.updates = updates;
    }

    WebResourceResponse answer(WebResourceRequest request) {
        String path = request.getUrl().getPath();
        if (!HOST.equals(request.getUrl().getHost()) || path == null) return missing();
        if (path.equals("/")) path = "/index.html";
        try {
            byte[] body = path.equals("/__speech.js") ? read("speech.js") : updates.read(path.substring(1));
            if (path.equals("/index.html")) body = withSpeech(body);
            return reply(body, type(path), header(request, "Range"));
        } catch (IOException e) {
            return missing();
        }
    }

    /** Music and sound players ask for a file in pieces ("Range"), and won't loop or seek without a proper answer. */
    private static WebResourceResponse reply(byte[] body, String type, String range) {
        Map<String, String> h = new HashMap<>();
        h.put("Accept-Ranges", "bytes");
        h.put("Cache-Control", "no-cache");
        String charset = type.startsWith("text/") || type.endsWith("json") ? "utf-8" : null;
        int from = 0, to = body.length - 1;
        boolean part = false;
        if (range != null && range.startsWith("bytes=") && range.indexOf(',') < 0) {
            try {
                String[] ends = range.substring(6).trim().split("-", 2);
                if (ends[0].isEmpty()) from = Math.max(0, body.length - Integer.parseInt(ends[1]));
                else {
                    from = Integer.parseInt(ends[0]);
                    if (!ends[1].isEmpty()) to = Math.min(to, Integer.parseInt(ends[1]));
                }
                part = true;
            } catch (NumberFormatException e) {
                from = 0;
            }
        }
        if (part && from > to) {
            h.put("Content-Range", "bytes */" + body.length);
            return new WebResourceResponse(type, charset, 416, "Range Not Satisfiable", h, new ByteArrayInputStream(new byte[0]));
        }
        int length = to - from + 1;
        h.put("Content-Length", String.valueOf(length));
        if (part) h.put("Content-Range", "bytes " + from + "-" + to + "/" + body.length);
        return new WebResourceResponse(type, charset, part ? 206 : 200, part ? "Partial Content" : "OK", h,
                new ByteArrayInputStream(body, from, length));
    }

    private static WebResourceResponse missing() {
        return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", new HashMap<>(), new ByteArrayInputStream(new byte[0]));
    }

    private byte[] read(String name) throws IOException {
        try (InputStream in = assets.open(name)) {
            ByteArrayOutputStream out = new ByteArrayOutputStream(Math.max(1024, in.available()));
            byte[] buf = new byte[65536];
            for (int n; (n = in.read(buf)) > 0; ) out.write(buf, 0, n);
            return out.toByteArray();
        }
    }

    /** speech.js goes ahead of the game's own scripts. */
    private static byte[] withSpeech(byte[] page) {
        String html = new String(page, StandardCharsets.UTF_8);
        int at = html.indexOf("<title>");
        if (at < 0) return page;
        return (html.substring(0, at) + SPEECH + html.substring(at)).getBytes(StandardCharsets.UTF_8);
    }

    private static String header(WebResourceRequest r, String name) {
        for (Map.Entry<String, String> e : r.getRequestHeaders().entrySet()) if (name.equalsIgnoreCase(e.getKey())) return e.getValue();
        return null;
    }

    private static String type(String path) {
        switch (path.substring(path.lastIndexOf('.') + 1).toLowerCase(Locale.ROOT)) {
            case "html": return "text/html";
            case "js": return "text/javascript";
            case "css": return "text/css";
            case "json": return "application/json";
            case "png": return "image/png";
            case "jpg": case "jpeg": return "image/jpeg";
            case "mp3": return "audio/mpeg";
            case "ogg": return "audio/ogg";
            case "wav": return "audio/wav";
            case "woff2": return "font/woff2";
            default: return "application/octet-stream";
        }
    }
}
