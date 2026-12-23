package app.vercel.shadowfolk.pico;

import android.content.Context;
import android.content.res.AssetManager;
import java.io.IOException;

/** The one server of this app, and the game's addresses. */
final class Game {
    /**
     * Always the same port: the browser keeps the player's progress per address,
     * so a new port would lose it.
     */
    static final int PORT = 18377;

    static final String PANEL = "http://localhost:" + PORT + "/?pico&app";
    static final String BROWSER = "http://localhost:" + PORT + "/?pico";

    private static GameServer server;

    private Game() {}

    static synchronized void start(Context context) throws IOException {
        if (server != null) return;
        AssetManager assets = context.getApplicationContext().getAssets();
        server = new GameServer(path -> assets.open("web/" + path), PORT);
    }
}
