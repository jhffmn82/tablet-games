package com.hoffman.arcade;

import android.content.Context;
import android.content.res.ColorStateList;
import android.graphics.Color;
import android.view.Gravity;
import android.view.View;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;

/** What shows for a moment while the app looks for a newer version of its game: the icon, and a bar if there is one. */
final class Cover extends LinearLayout {

    private final TextView words;
    private final ProgressBar bar;

    Cover(Context c) {
        super(c);
        float dp = getResources().getDisplayMetrics().density;
        setOrientation(VERTICAL);
        setGravity(Gravity.CENTER);
        setBackgroundColor(Color.BLACK);
        setClickable(true);                                 // taps don't reach a game underneath
        ImageView icon = new ImageView(c);
        icon.setImageDrawable(c.getApplicationInfo().loadIcon(c.getPackageManager()));
        addView(icon, new LayoutParams((int) (112 * dp), (int) (112 * dp)));
        words = new TextView(c);
        words.setTextColor(Color.WHITE);
        words.setTextSize(20);
        words.setGravity(Gravity.CENTER);
        LayoutParams w = new LayoutParams(LayoutParams.WRAP_CONTENT, LayoutParams.WRAP_CONTENT);
        w.topMargin = (int) (24 * dp);
        addView(words, w);
        bar = new ProgressBar(c, null, android.R.attr.progressBarStyleHorizontal);
        bar.setMax(1000);
        bar.setProgressTintList(ColorStateList.valueOf(0xFF3DDC84));
        LayoutParams b = new LayoutParams((int) (280 * dp), (int) (12 * dp));
        b.topMargin = (int) (16 * dp);
        addView(bar, b);
        looking();
    }

    void looking() {
        words.setText("");
        bar.setVisibility(View.INVISIBLE);
    }

    void progress(long done, long total) {
        words.setText("Getting the newest version");
        bar.setVisibility(View.VISIBLE);
        bar.setProgress(total == 0 ? 1000 : (int) (1000 * done / total));
    }
}
