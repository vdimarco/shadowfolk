package app.vercel.shadowfolk.pico;

import java.io.BufferedOutputStream;
import java.io.BufferedReader;
import java.io.Closeable;
import java.io.FileNotFoundException;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.InetAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * A small read-only web server for the game's own files, reachable from this
 * device only. No Android classes, so plain unit tests can run it.
 */
final class GameServer implements Closeable {
    /** Where the files come from: the app's assets, or a map in tests. */
    interface Files {
        InputStream open(String path) throws IOException;
    }

    private final Files files;
    private final ServerSocket socket;
    private final ExecutorService pool = Executors.newFixedThreadPool(6, r -> {
        Thread t = new Thread(r, "game-server");
        t.setDaemon(true);
        return t;
    });

    /** Starts at once. Port 0 picks a free port. */
    GameServer(Files files, int port) throws IOException {
        this.files = files;
        socket = new ServerSocket(port, 32, InetAddress.getByAddress("localhost", new byte[] {127, 0, 0, 1}));
        Thread t = new Thread(this::accept, "game-server-accept");
        t.setDaemon(true);
        t.start();
    }

    int port() {
        return socket.getLocalPort();
    }

    @Override
    public void close() throws IOException {
        socket.close();
        pool.shutdownNow();
    }

    private void accept() {
        while (!socket.isClosed()) {
            try {
                Socket s = socket.accept();
                pool.execute(() -> serve(s));
            } catch (IOException e) {
                // closed, or one connection failed: the loop condition decides
            }
        }
    }

    private void serve(Socket s) {
        try (s) {
            s.setSoTimeout(10_000);
            BufferedReader in = new BufferedReader(new InputStreamReader(s.getInputStream(), StandardCharsets.US_ASCII));
            String request = in.readLine();
            if (request == null) return;
            for (String h = in.readLine(); h != null && !h.isEmpty(); h = in.readLine()) {
                // the headers are not needed
            }
            OutputStream out = new BufferedOutputStream(s.getOutputStream(), 64 * 1024);
            answer(request, out);
            out.flush();
        } catch (IOException e) {
            // the browser went away
        }
    }

    private void answer(String request, OutputStream out) throws IOException {
        String[] parts = request.split(" ");
        if (parts.length != 3 || !(parts[0].equals("GET") || parts[0].equals("HEAD"))) {
            head(out, "405 Method Not Allowed", "text/plain");
            return;
        }
        String path = path(parts[1]);
        if (path == null) {
            head(out, "400 Bad Request", "text/plain");
            return;
        }
        try (InputStream file = files.open(path)) {
            head(out, "200 OK", type(path));
            if (parts[0].equals("GET")) {
                byte[] buf = new byte[64 * 1024];
                for (int n = file.read(buf); n >= 0; n = file.read(buf)) out.write(buf, 0, n);
            }
        } catch (FileNotFoundException e) {
            head(out, "404 Not Found", "text/plain");
        }
    }

    private static void head(OutputStream out, String status, String type) throws IOException {
        // the end of the connection marks the end of the file, so no length is needed
        String h = "HTTP/1.1 " + status + "\r\nContent-Type: " + type
                + "\r\nCache-Control: no-cache\r\nConnection: close\r\n\r\n";
        out.write(h.getBytes(StandardCharsets.US_ASCII));
    }

    /** The file a request asks for, or null when it tries to leave the game's folder. */
    static String path(String target) {
        String p = target.split("[?#]", 2)[0];
        try {
            p = URLDecoder.decode(p.replace("+", "%2B"), "UTF-8");
        } catch (IllegalArgumentException | java.io.UnsupportedEncodingException e) {
            return null;
        }
        if (!p.startsWith("/") || p.contains("\\") || p.indexOf('\0') >= 0) return null;
        for (String part : p.split("/")) if (part.equals("..")) return null;
        p = p.substring(1);
        return p.isEmpty() ? "index.html" : p;
    }

    static String type(String path) {
        switch (path.substring(path.lastIndexOf('.') + 1).toLowerCase(Locale.ROOT)) {
            case "html": return "text/html; charset=utf-8";
            case "js": return "text/javascript; charset=utf-8";
            case "json": return "application/json; charset=utf-8";
            case "webmanifest": return "application/manifest+json; charset=utf-8";
            case "css": return "text/css; charset=utf-8";
            case "wasm": return "application/wasm";
            case "glb": return "model/gltf-binary";
            case "webp": return "image/webp";
            case "png": return "image/png";
            default: return "application/octet-stream";
        }
    }
}
