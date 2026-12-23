package app.vercel.shadowfolk.pico;

import static org.junit.Assert.assertArrayEquals;
import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNull;

import java.io.ByteArrayInputStream;
import java.io.FileNotFoundException;
import java.io.IOException;
import java.net.HttpURLConnection;
import java.net.Proxy;
import java.net.URL;
import java.util.Map;
import java.util.stream.IntStream;
import org.junit.After;
import org.junit.Before;
import org.junit.Test;

public class GameServerTest {
    private final byte[] model = new byte[300_000];
    private GameServer server;

    @Before
    public void start() throws IOException {
        for (int i = 0; i < model.length; i++) model[i] = (byte) (i * 31);
        Map<String, byte[]> files = Map.of("index.html", "<p>hi</p>".getBytes(), "assets/hand.glb", model);
        server = new GameServer(path -> {
            byte[] b = files.get(path);
            if (b == null) throw new FileNotFoundException(path);
            return new ByteArrayInputStream(b);
        }, 0);
    }

    @After
    public void stop() throws IOException {
        server.close();
    }

    private HttpURLConnection get(String path) throws IOException {
        return (HttpURLConnection) new URL("http://localhost:" + server.port() + path).openConnection(Proxy.NO_PROXY);
    }

    @Test
    public void servesTheGame() throws IOException {
        HttpURLConnection c = get("/?pico&app");
        assertEquals(200, c.getResponseCode());
        assertEquals("text/html; charset=utf-8", c.getContentType());
        assertArrayEquals("<p>hi</p>".getBytes(), c.getInputStream().readAllBytes());
    }

    @Test
    public void servesManyFilesAtOnce() {
        IntStream.range(0, 40).parallel().forEach(i -> {
            try {
                HttpURLConnection c = get("/assets/hand.glb");
                assertEquals("model/gltf-binary", c.getContentType());
                assertArrayEquals(model, c.getInputStream().readAllBytes());
            } catch (IOException e) {
                throw new AssertionError(e);
            }
        });
    }

    @Test
    public void refusesTheRest() throws IOException {
        assertEquals(404, get("/nothing.js").getResponseCode());
        HttpURLConnection post = get("/");
        post.setRequestMethod("POST");
        assertEquals(405, post.getResponseCode());
        assertNull(GameServer.path("/../secret"));
        assertNull(GameServer.path("/a/%2e%2e/%2e%2e/secret"));
        assertNull(GameServer.path("/bad%zz"));
        assertEquals("a b+c.png", GameServer.path("/a%20b+c.png?x=1"));
    }
}
