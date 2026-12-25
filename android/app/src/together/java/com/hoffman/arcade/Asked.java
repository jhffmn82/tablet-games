package com.hoffman.arcade;

import android.app.Activity;
import android.app.AlertDialog;
import android.app.PendingIntent;
import android.content.Intent;
import android.os.Bundle;
import android.util.Log;

/**
 * The invitation as a question in the middle of the screen. Android opens it by itself when it can't keep the notification
 * at the top (Invited.show). It never joins without a tap.
 */
public class Asked extends Activity {

    private static Asked open;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        if (open != null) open.finish();
        open = this;
        Intent i = getIntent();
        AlertDialog d = new AlertDialog.Builder(this, android.R.style.Theme_Material_Dialog_Alert)
                .setTitle(i.getStringExtra("title"))
                .setPositiveButton("Play", (x, n) -> send(i.getParcelableExtra("play")))
                .setNegativeButton("Not now", (x, n) -> send(i.getParcelableExtra("no")))
                .setOnDismissListener(x -> finish())
                .create();
        d.setCanceledOnTouchOutside(false);     // a finger that is busy playing would close it at once
        d.show();
    }

    private void send(PendingIntent what) {
        try {
            what.send();
        } catch (PendingIntent.CanceledException e) {
            Log.w("Asked", e);
        }
    }

    static void close() { if (open != null) open.finish(); }

    @Override
    protected void onDestroy() {
        if (open == this) open = null;
        super.onDestroy();
    }
}
