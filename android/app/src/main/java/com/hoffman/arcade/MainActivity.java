package com.hoffman.arcade;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;

import java.io.File;
import java.io.IOException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * A full-screen home for one web game. The whole game is inside the app and is served to the WebView under a
 * made-up https address, so it needs no internet, and its saves (localStorage) stay with the app.
 *
 * Each time it opens it first looks for a newer version of the game (Updates.java). With no connection, or a slow one,
 * it starts what it has.
 */
public class MainActivity extends Activity {

    private static final String HOME = "https://" + Files.HOST + "/index.html";

    private static final long LOOK = 3000;          // how long the game may be held up by looking for a newer version,
    private static final long DOWNLOAD = 25000;     // and by downloading one. After that it goes on behind the game.
    private static final long SHORT = 60000;        // back after this long: check the permissions again (Needs.java)
    private static final long AWAY = 30 * 60000;    // coming back after this long counts as opening it again

    private static final ExecutorService BACKGROUND = Executors.newSingleThreadExecutor();

    private final Handler main = new Handler(Looper.getMainLooper());
    private Updates updates;
    private Cover cover;
    private FrameLayout root;
    private Runnable start;         // while the cover is up: what takes it down
    private long left;              // when the app went to the background
    private boolean asked;

    private WebView web;            // null until the game starts
    private Speech speech;
    private Link link;
    private long lastBack;
    private final Runnable bars = () -> { if (hasWindowFocus()) hideBars(); };

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (Build.VERSION.SDK_INT >= 28) {
            WindowManager.LayoutParams p = getWindow().getAttributes();
            // Around a camera hole too, wherever it is: otherwise there's a black strip beside it.
            p.layoutInDisplayCutoutMode = Build.VERSION.SDK_INT >= 30 ? WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS
                    : WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(p);
        }
        try {
            updates = new Updates(getAssets()::open, new File(getFilesDir(), "game"), getString(R.string.site) + "updates/", getString(R.string.game));
        } catch (IOException e) {
            throw new IllegalStateException(e);     // the app was built without its files
        }
        root = new FrameLayout(this);
        root.setBackgroundColor(Color.BLACK);
        cover = new Cover(this);
        root.addView(cover);
        setContentView(root);
        hideBars();
        if (Build.VERSION.SDK_INT >= 30) {
            // The keyboard, a question or a notification can bring the bars back.
            root.setOnApplyWindowInsetsListener((v, in) -> {
                main.removeCallbacks(bars);
                if (in.isVisible(WindowInsets.Type.statusBars()) || in.isVisible(WindowInsets.Type.navigationBars())) main.postDelayed(bars, 800);
                return v.onApplyWindowInsets(in);
            });
        }
        refresh();
    }

    /** Covers the screen, looks for a newer version, then starts the game (or, coming back to it, starts it over only if there's a newer one). */
    private void refresh() {
        if (start != null) return;
        cover.looking();
        cover.setVisibility(View.VISIBLE);
        cover.bringToFront();
        final Runnable go = new Runnable() {
            @Override
            public void run() {
                if (start != this || isDestroyed()) return;
                start = null;
                main.removeCallbacks(this);
                if (web == null || updates.waiting()) {
                    close();
                    updates.use();
                    open();
                }
                cover.setVisibility(View.GONE);
                if (!offerApp()) link.check();
            }
        };
        start = go;
        main.postDelayed(go, LOOK);
        BACKGROUND.execute(() -> {
            final boolean[] downloading = {false};
            final long[] shown = {0};
            try {
                updates.fetch((done, total) -> {
                    long now = SystemClock.elapsedRealtime();
                    if (total == 0 || (downloading[0] && now - shown[0] < 60)) return;
                    shown[0] = now;
                    final boolean first = !downloading[0];
                    downloading[0] = true;
                    main.post(() -> {
                        if (start != go) return;
                        if (first) {
                            main.removeCallbacks(go);
                            main.postDelayed(go, DOWNLOAD);
                        }
                        cover.progress(done, total);
                    });
                });
            } catch (IOException e) {
                // no connection, or a bad one: play what's here
            }
            main.post(go);
        });
    }

    /** The app around the game can't replace itself. When there's a newer one, offer the page that has it. */
    private boolean offerApp() {
        int mine;
        try {
            mine = getPackageManager().getPackageInfo(getPackageName(), 0).versionCode;
        } catch (android.content.pm.PackageManager.NameNotFoundException e) {
            return false;
        }
        if (asked || updates.newestApp() <= mine) return false;
        asked = true;
        new AlertDialog.Builder(this)
                .setTitle("There's a new version of this app")
                .setMessage("Ask a grown-up to install it. Saved games stay.")
                .setPositiveButton("Get it", (d, w) -> {
                    try {
                        startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(getString(R.string.site))));
                    } catch (RuntimeException e) {
                        Toast.makeText(this, getString(R.string.site), Toast.LENGTH_LONG).show();
                    }
                })
                .setNegativeButton("Later", null)
                .setOnDismissListener(d -> { if (!isDestroyed()) link.check(); })
                .show();
        return true;
    }

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    private void open() {
        web = new WebView(this);
        web.setBackgroundColor(Color.BLACK);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setLongClickable(false);
        web.setOnLongClickListener(v -> true);          // no text-selection handles under a held button
        web.setHapticFeedbackEnabled(false);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setSupportZoom(false);
        s.setUseWideViewPort(true);
        s.setTextZoom(100);                             // the tablet's font size setting would break the layouts
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);

        speech = new Speech(this, web);
        web.addJavascriptInterface(speech, "AndroidSpeech");
        link = new Link(this, web);                     // src/hangman, or the empty one in src/alone

        final Files files = new Files(getAssets(), updates);
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                return files.answer(r);
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                return !Files.HOST.equals(r.getUrl().getHost());
            }

            // Android closed the page's process to free memory: start the game again instead of crashing.
            @Override
            public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
                close();
                open();
                return true;
            }
        });
        root.addView(web, 0);
        hideBars();
        web.loadUrl(HOME);
        link.opened(getIntent());
    }

    @Override
    protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        setIntent(i);
        if (link != null && web != null) link.opened(i);
    }

    private void close() {
        if (web == null) return;
        speech.shutdown();
        link.shutdown();
        ViewGroup parent = (ViewGroup) web.getParent();
        if (parent != null) parent.removeView(web);
        web.destroy();
        web = null;
    }

    private void hideBars() {
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_FULLSCREEN
                | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController c = getWindow().getInsetsController();
            if (c == null) return;
            c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            c.hide(WindowInsets.Type.systemBars());
        }
    }

    @Override
    public void onWindowFocusChanged(boolean focus) {
        super.onWindowFocusChanged(focus);
        if (focus) hideBars();
    }

    @Override
    protected void onPause() {
        left = SystemClock.elapsedRealtime();
        if (web != null) speech.stop();
        if (web != null) web.onPause();                                  // the page sees itself hidden: it pauses, goes quiet and saves
        super.onPause();
    }

    @Override
    protected void onRestart() {
        super.onRestart();
        long away = SystemClock.elapsedRealtime() - left;
        if (web != null && start == null && away > SHORT && away <= AWAY) link.check();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (web != null) web.onResume();
        hideBars();
        if (left > 0 && SystemClock.elapsedRealtime() - left > AWAY) refresh();
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] names, int[] results) {
        super.onRequestPermissionsResult(code, names, results);
        if (link == null) return;
        link.answered();
        if (code == 3) link.asked(results.length > 0);      // Needs.CODE
    }

    @Override
    protected void onDestroy() {
        main.removeCallbacks(bars);
        close();
        super.onDestroy();
    }

    /** Back goes to the game first (pause, or out of a menu). When it has nowhere to go, a second press leaves. */
    @Override
    public void onBackPressed() {
        if (web == null) {
            finish();
            return;
        }
        web.evaluateJavascript("!!(window.__back && window.__back())", handled -> {
            if ("true".equals(handled)) return;
            long now = SystemClock.elapsedRealtime();
            if (now - lastBack < 2500) {
                finish();
                return;
            }
            lastBack = now;
            Toast.makeText(this, "Press back again to leave  \u00b7  version " + updates.build() / 100 % 100000000, Toast.LENGTH_SHORT).show();
        });
    }
}
