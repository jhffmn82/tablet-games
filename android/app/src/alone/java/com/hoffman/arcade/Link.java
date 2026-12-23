package com.hoffman.arcade;

import android.app.Activity;
import android.webkit.WebView;

/** For the games that don't link tablets: does nothing, and asks for no permissions. */
final class Link {
    Link(Activity activity, WebView web) { }
    void answered() { }
    void shutdown() { }
}
