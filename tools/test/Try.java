package com.hoffman.arcade;

import java.io.*;

/** Runs Updates on a PC, for tools/test_updates.py:  one line in, tab separated (bundle folder, saved folder, site,
 * then paths to read), one line out. */
public class Try {
    public static void main(String[] none) throws Exception {
        BufferedReader in = new BufferedReader(new InputStreamReader(System.in));
        for (String line; (line = in.readLine()) != null; ) System.out.println(one(line.split("\t")));
    }

    private static String one(String[] a) throws Exception {
        Updates u = new Updates(n -> new FileInputStream(new File(a[0], n)), new File(a[1]), a[2], "g");
        long before = u.build(), t = System.currentTimeMillis(), most[] = {0};
        String how;
        try { how = u.fetch((d, all) -> most[0] = Math.max(most[0], all)) ? "new" : "same"; } catch (IOException e) { how = "failed"; }
        long ms = System.currentTimeMillis() - t;
        String during = new String(u.read("index.html"));
        u.use();
        StringBuilder s = new StringBuilder();
        for (int i = 3; i < a.length; i++) {
            String got;
            try { got = new String(u.read(a[i])); } catch (IOException e) { got = "-"; }
            s.append('|').append(got);
        }
        return how + "|" + before + ">" + u.build() + "|" + most[0] + "|" + during + s + "|app" + u.newestApp() + "|" + ms;
    }
}
