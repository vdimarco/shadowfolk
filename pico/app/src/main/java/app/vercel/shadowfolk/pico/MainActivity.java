package app.vercel.shadowfolk.pico;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.util.Log;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;
import java.io.IOException;

/**
 * The flat panel that opens with the app: the theater behind a short how-to and
 * one button. The button opens the same game in PICO Browser, where VR starts.
 */
public final class MainActivity extends Activity {
    private static final String TAG = "Shadowfolk";
    /** PICO Browser, then its package name on headsets for the US. */
    private static final String[] PICO_BROWSERS = {"com.picoxr.browser", "com.picoxr.browser.ttp"};

    private WebView web;

    @Override
    @SuppressLint("SetJavaScriptEnabled") // the page is our own, from this app's assets
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        try {
            Game.start(this);
        } catch (IOException e) {
            Log.e(TAG, "no server", e);
            Toast.makeText(this, R.string.server_failed, Toast.LENGTH_LONG).show();
            finish();
            return;
        }
        web = new WebView(this);
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.setWebChromeClient(new WebChromeClient());
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return !"localhost".equals(request.getUrl().getHost()); // the panel shows the game and nothing else
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                Log.i(TAG, "panel ready");
            }
        });
        web.addJavascriptInterface(new Bridge(), "ShadowfolkApp");
        setContentView(web);
        web.loadUrl(Game.PANEL);
    }

    @Override
    protected void onPause() {
        super.onPause();
        if (web != null) web.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (web != null) web.onResume();
    }

    @Override
    protected void onDestroy() {
        if (web != null) web.destroy();
        super.onDestroy();
    }

    private void openBrowser() {
        startForegroundService(new Intent(this, KeepAliveService.class));
        Intent view = new Intent(Intent.ACTION_VIEW, Uri.parse(Game.BROWSER)).addCategory(Intent.CATEGORY_BROWSABLE);
        for (String browser : PICO_BROWSERS) if (tryOpen(new Intent(view).setPackage(browser))) return;
        if (!tryOpen(view)) Toast.makeText(this, R.string.no_browser, Toast.LENGTH_LONG).show();
    }

    private boolean tryOpen(Intent intent) {
        try {
            startActivity(intent);
            Log.i(TAG, "opened in " + (intent.getPackage() == null ? "the default browser" : intent.getPackage()));
            return true;
        } catch (ActivityNotFoundException e) {
            return false;
        }
    }

    /** What the page can ask of the app: window.ShadowfolkApp (see src/game/platform.ts). */
    private final class Bridge {
        @JavascriptInterface
        public void openBrowser() {
            runOnUiThread(MainActivity.this::openBrowser);
        }
    }
}
