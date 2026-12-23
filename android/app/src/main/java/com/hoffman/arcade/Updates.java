package com.hoffman.arcade;

import java.io.BufferedReader;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileNotFoundException;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.StringReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;

/**
 * Keeps the game's files current. The app is built with a whole copy of the game and a list of its files; the
 * install site has the newest list. fetch() downloads only the files that changed, checks each against its SHA-256,
 * and only when all of them are here writes down the new list. So a lost connection or a bad file changes nothing,
 * and the app always has a complete version to start.
 *
 * A list is text:  "build 20261223150000", "app 1", then a line "sha256 bytes path" for each file.
 * No Android in here, so tools/test_updates.py can run it on a PC.
 */
final class Updates {

    interface Bundle { InputStream open(String name) throws IOException; }
    interface Progress { void at(long done, long total); }

    static final class Listing {
        long build;
        int app;                                                    // the newest app itself, by versionCode
        String text;
        final Map<String, String> sha = new LinkedHashMap<>();      // path: hash
        final Map<String, Long> size = new LinkedHashMap<>();       // hash: bytes

        static Listing parse(String text) throws IOException {
            Listing l = new Listing();
            l.text = text;
            BufferedReader in = new BufferedReader(new StringReader(text));
            try {
                for (String s; (s = in.readLine()) != null; ) {
                    if (s.isEmpty()) continue;
                    String[] p = s.split(" ", 3);
                    if (p[0].equals("build")) l.build = Long.parseLong(p[1]);
                    else if (p[0].equals("app")) l.app = Integer.parseInt(p[1]);
                    else {
                        if (!p[0].matches("[0-9a-f]{64}")) throw new IOException("bad list");
                        l.sha.put(p[2], p[0]);
                        l.size.put(p[0], Long.parseLong(p[1]));
                    }
                }
            } catch (RuntimeException e) {                          // a Wi-Fi sign-in page, not our list
                throw new IOException("bad list", e);
            }
            if (l.build == 0 || !l.sha.containsKey("index.html")) throw new IOException("bad list");
            return l;
        }
    }

    private final Bundle bundle;
    private final File dir, list;
    private final String site, game;
    private final Listing bundled;
    private final Set<String> inApp;
    private volatile Listing active;        // what the game is running from
    private volatile Listing best;          // the newest complete version here, for the next start
    private volatile int newestApp;

    Updates(Bundle bundle, File dir, String site, String game) throws IOException {
        this.bundle = bundle;
        this.dir = dir;
        this.site = site;
        this.game = game;
        list = new File(dir, "files.txt");
        dir.mkdirs();
        bundled = Listing.parse(new String(all(bundle.open("files.txt")), StandardCharsets.UTF_8));
        inApp = new HashSet<>(bundled.sha.values());
        best = bundled;
        try {
            Listing l = Listing.parse(new String(all(new FileInputStream(list)), StandardCharsets.UTF_8));
            if (l.build > bundled.build && complete(l)) best = l;
        } catch (IOException e) {
            // nothing downloaded yet
        }
        active = best;
    }

    long build() { return active.build; }
    boolean waiting() { return best.build > active.build; }
    int newestApp() { return newestApp; }

    /** Start using the newest version that's here. Only between games: a running one must not change under itself. */
    void use() { active = best; }

    byte[] read(String path) throws IOException {
        String sha = active.sha.get(path);
        if (sha == null) throw new FileNotFoundException(path);
        if (sha.equals(bundled.sha.get(path))) return all(bundle.open("www/" + path));
        File f = new File(dir, sha);
        if (f.exists()) return all(new FileInputStream(f));
        for (Map.Entry<String, String> e : bundled.sha.entrySet()) {   // the same file under another name
            if (e.getValue().equals(sha)) return all(bundle.open("www/" + e.getKey()));
        }
        throw new FileNotFoundException(path);
    }

    /** Looks for a newer version and brings it in. Returns true if one is now waiting. Throws if there's no connection. */
    synchronized boolean fetch(Progress progress) throws IOException {
        String fresh = "?t=" + System.currentTimeMillis();             // past any cache that still has the old list
        Listing l = Listing.parse(new String(all(open(site + game + ".txt" + fresh)), StandardCharsets.UTF_8));
        newestApp = l.app;
        tidy(l);
        if (l.build <= best.build) return waiting();

        Map<String, Long> need = new LinkedHashMap<>();
        long total = 0, done = 0;
        for (String sha : l.sha.values()) {
            if (inApp.contains(sha) || need.containsKey(sha) || here(sha, l)) continue;
            need.put(sha, l.size.get(sha));
            total += l.size.get(sha);
        }
        progress.at(0, total);
        for (Map.Entry<String, Long> n : need.entrySet()) {
            download(n.getKey(), n.getValue(), done, total, progress);
            done += n.getValue();
        }
        if (!complete(l)) throw new IOException("incomplete");
        File next = new File(dir, "files.txt.new");
        try (FileOutputStream out = new FileOutputStream(next)) {
            out.write(l.text.getBytes(StandardCharsets.UTF_8));
            out.getFD().sync();
        }
        list.delete();                                                 // some systems won't rename over a file
        if (!next.renameTo(list)) throw new IOException("couldn't save the list");
        best = l;
        return true;
    }

    private void download(String sha, long size, long before, long total, Progress progress) throws IOException {
        File part = File.createTempFile("part", null, dir);
        try {
            MessageDigest hash = MessageDigest.getInstance("SHA-256");
            long got = 0;
            try (InputStream in = open(site + "files/" + sha); FileOutputStream out = new FileOutputStream(part)) {
                byte[] buf = new byte[65536];
                for (int n; (n = in.read(buf)) > 0; ) {
                    if ((got += n) > size) throw new IOException("too long");
                    hash.update(buf, 0, n);
                    out.write(buf, 0, n);
                    progress.at(before + got, total);
                }
                out.getFD().sync();
            }
            StringBuilder hex = new StringBuilder();
            for (byte b : hash.digest()) hex.append(String.format("%02x", b));
            if (got != size || !hex.toString().equals(sha)) throw new IOException("damaged");
            if (!part.renameTo(new File(dir, sha))) throw new IOException("couldn't save");
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        } finally {
            part.delete();
        }
    }

    private static InputStream open(String address) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(address).openConnection();
        c.setConnectTimeout(5000);
        c.setReadTimeout(10000);
        c.setUseCaches(false);
        c.setRequestProperty("Accept-Encoding", "identity");
        if (c.getResponseCode() != 200) {
            c.disconnect();
            throw new IOException("answer " + c.getResponseCode());
        }
        return c.getInputStream();
    }

    private boolean here(String sha, Listing l) {
        return new File(dir, sha).length() == l.size.get(sha);
    }

    private boolean complete(Listing l) {
        for (String sha : l.sha.values()) if (!inApp.contains(sha) && !here(sha, l)) return false;
        return true;
    }

    /** Drops files left from older versions. Ones that came for the newest before a download was cut off stay, so it picks up from there. */
    private void tidy(Listing newest) {
        File[] all = dir.listFiles();
        if (all == null) return;
        for (File f : all) {
            String n = f.getName();
            boolean old = n.matches("[0-9a-f]{64}") && !active.sha.containsValue(n) && !best.sha.containsValue(n) && !newest.sha.containsValue(n);
            if (old || n.startsWith("part")) f.delete();
        }
    }

    private static byte[] all(InputStream from) throws IOException {
        try (InputStream in = from) {
            ByteArrayOutputStream out = new ByteArrayOutputStream(Math.max(1024, in.available()));
            byte[] buf = new byte[65536];
            for (int n; (n = in.read(buf)) > 0; ) out.write(buf, 0, n);
            return out.toByteArray();
        }
    }
}
