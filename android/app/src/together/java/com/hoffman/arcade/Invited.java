package com.hoffman.arcade;

import android.app.KeyguardManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.bluetooth.le.BluetoothLeScanner;
import android.bluetooth.le.ScanResult;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.PowerManager;
import android.os.SystemClock;

import java.util.List;

/**
 * Woken by Android when a tablet nearby looks for players or invites this one, also when the game is closed (Air.arm).
 * That happens for every repeat of a message, several times a second, one after another. So nothing here may wait: an
 * invitation would end up behind a pile of old calls.
 */
public class Invited extends BroadcastReceiver {

    static final String HEARD = "heard", NOT_NOW = "not now";
    private static final String CHANNEL = "calls", OLD_CHANNEL = "invites";
    private static final int ANSWERING = 8000;
    private static final long SAME = Invites.WAIT + 60000;        // the same invitation is heard many times
    private static final long STALE = 30_000_000_000L;      // nanoseconds

    private static long answeredAt = -ANSWERING;

    @Override
    public void onReceive(Context c, Intent i) {
        String what = String.valueOf(i.getAction());
        if (what.equals(HEARD)) {
            List<ScanResult> heard = i.getParcelableArrayListExtra(BluetoothLeScanner.EXTRA_LIST_SCAN_RESULT);
            if (heard != null) hear(c, heard);
        } else if (what.equals(NOT_NOW)) {
            clear(c);
            answer(c, Air.note(c, Air.ANSWER, i.getIntExtra("from", 0), i.getIntExtra("number", 0), Air.NOT_NOW));
        } else if (what.equals(Intent.ACTION_BOOT_COMPLETED) || what.equals(Intent.ACTION_MY_PACKAGE_REPLACED)) {
            Air.rearm(c);
        }
    }

    /** What came in: through Android, or straight from Air.ear while the game is open. The same thing often comes both ways. */
    static void hear(Context c, List<ScanResult> heard) {
        Air.Note call = null;
        for (ScanResult r : heard) {
            if (SystemClock.elapsedRealtimeNanos() - r.getTimestampNanos() > STALE) continue;
            Air.Note n = Air.Note.read(c, r);
            if (n == null) continue;
            if (n.kind == Air.INVITE && n.to == Air.me(c)) {
                invited(c, n);
                return;
            }
            if (n.kind == Air.CANCEL && n.to == Air.me(c)) {
                // The one who invited has gone away: take the invitation down.
                if ((Air.hex(n.from) + n.number).equals(Air.saved(c).getString("last", ""))) clear(c);
                return;
            }
            if (n.kind == Air.CALL) call = n;
        }
        long now = SystemClock.elapsedRealtime();
        if (call == null || Invites.searching || now - answeredAt < ANSWERING) return;     // searching ourselves: they hear that
        answeredAt = now;
        answer(c, Air.note(c, Air.HERE, 0, 0, 0));
    }

    /** Say it for a few seconds. Android lets us live for at least that long, and wakes us again with every repeat. */
    private static void answer(Context c, byte[] note) {
        Air.say(c.getApplicationContext(), note, ANSWERING);
    }

    private static void invited(Context c, Air.Note n) {
        String which = Air.hex(n.from) + n.number;
        long now = System.currentTimeMillis();
        // Not only the last one: a tablet with an older version of this app can go on sending old invitations between new ones.
        StringBuilder heard = new StringBuilder();
        int kept = 0;
        for (String h : Air.saved(c).getString("heard", "").split(" ")) {
            int at = h.indexOf('@');
            if (at < 0) continue;
            long then = Long.parseLong(h.substring(at + 1));
            if (now - then >= SAME || now < then) continue;
            if (h.substring(0, at).equals(which)) return;
            if (kept++ < 12) heard.append(' ').append(h);
        }
        Air.saved(c).edit().putString("last", which).putString("heard", which + '@' + now + heard).commit();
        String who = n.name.isEmpty() ? "Someone" : n.name;
        show(c, n, who);
        answer(c, Air.note(c, Air.ANSWER, n.from, n.number, Air.GOT));
    }

    /**
     * It has to be seen by someone who is busy in a game, ours or any other. So it asks for the whole screen, as a phone call does:
     * while the tablet is in use Android then doesn't open that, but keeps the notification at the top, over everything, until
     * it's answered or swiped away. An ordinary one is gone after a few seconds, and a game hides the bar it goes to.
     */
    private static void show(Context c, Air.Note n, String who) {
        NotificationManager m = c.getSystemService(NotificationManager.class);
        NotificationChannel channel = new NotificationChannel(CHANNEL, "Invitations to play", NotificationManager.IMPORTANCE_HIGH);
        channel.setDescription("When someone nearby wants to play with you");
        channel.enableVibration(true);
        m.deleteNotificationChannel(OLD_CHANNEL);
        m.createNotificationChannel(channel);
        String game = c.getApplicationInfo().loadLabel(c.getPackageManager()).toString();
        PendingIntent play = PendingIntent.getActivity(c, 2, new Intent(c, MainActivity.class).setAction(Intent.ACTION_VIEW)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP)
                .putExtra("key", Air.hex(n.from)).putExtra("name", who).putExtra("from", n.from).putExtra("number", n.number),
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        PendingIntent no = PendingIntent.getBroadcast(c, 3, new Intent(c, Invited.class).setAction(NOT_NOW).putExtra("from", n.from).putExtra("number", n.number),
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        String title = who + " wants to play " + game;
        Notification.Builder b = new Notification.Builder(c, CHANNEL)
                .setSmallIcon(android.R.drawable.stat_notify_chat)
                .setContentTitle(title)
                .setContentText("Tap to join.")
                .setCategory(Notification.CATEGORY_CALL)
                .setVisibility(Notification.VISIBILITY_PUBLIC)
                .setContentIntent(play)
                .setAutoCancel(true)
                .setTimeoutAfter(Invites.WAIT)
                .addAction(new Notification.Action.Builder(null, "Play", play).build())
                .addAction(new Notification.Action.Builder(null, "Not now", no).build());
        // Not while the tablet sleeps: it would light up and open the question on the lock screen.
        if (c.getSystemService(PowerManager.class).isInteractive() && !c.getSystemService(KeyguardManager.class).isKeyguardLocked()) {
            b.setFullScreenIntent(PendingIntent.getActivity(c, 4, new Intent(c, Asked.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                    .putExtra("title", title).putExtra("play", play).putExtra("no", no),
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE), true);
        }
        m.notify(1, b.build());
    }

    static void clear(Context c) {
        c.getSystemService(NotificationManager.class).cancel(1);
        Asked.close();
    }
}
