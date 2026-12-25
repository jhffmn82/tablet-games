package com.hoffman.arcade;

import android.app.Activity;
import android.content.Intent;
import android.webkit.WebView;

/** For the games that don't link tablets: does nothing, and asks for no permissions. */
final class Link {
    Link(Activity activity, WebView web) { }
    void opened(Intent i) { }
    void answered() { }
    void check() { }
    void asked(boolean answered) { }
    void shutdown() { }
}
