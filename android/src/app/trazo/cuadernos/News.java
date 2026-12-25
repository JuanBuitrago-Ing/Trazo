package app.trazo.cuadernos;

import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.os.Build;
import android.util.Base64;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.PublicKey;
import java.security.cert.CertificateFactory;
import org.json.JSONObject;

/**
 * Versiones nuevas sin instalar otro APK. Se bajan solas y se usan al volver a abrir la app o cuando la
 * persona toca Actualizar. Los cuadernos no se tocan: viven en el navegador, no en estos archivos.
 */
final class News {
    /** Lo que se le cuenta a la página: `lista` y el nombre, `al dia`, `instalar` o `sin internet`. */
    interface Told { void told(String what, String name); }

    private final Context app;
    private final SharedPreferences notes;
    private final File home;
    /** En las tiendas la dirección va vacía: allá las versiones nuevas llegan por la tienda. */
    final boolean store;
    private int installed;
    private String installedName = "";
    private boolean busy;

    /** Carpeta de la versión que se está usando. `null` es la que venía en el APK. */
    File root;
    private int now;
    private String nowName;

    News(Context c) {
        app = c.getApplicationContext();
        notes = app.getSharedPreferences("novedades", Context.MODE_PRIVATE);
        home = new File(app.getFilesDir(), "versiones");
        store = app.getString(R.string.novedades).isEmpty();
        try {
            PackageInfo i = app.getPackageManager().getPackageInfo(app.getPackageName(), 0);
            installed = i.versionCode;
            installedName = i.versionName;
        } catch (PackageManager.NameNotFoundException e) { /* siempre está */ }
        choose();
    }

    private static int code(File dir) {
        try {
            return Integer.parseInt(dir.getName());
        } catch (NumberFormatException e) {
            return -1;
        }
    }

    /** La más nueva que no haya fallado. */
    private void choose() {
        root = null;
        now = installed;
        nowName = installedName;
        File[] all = home.listFiles();
        if (all == null) return;
        if (store) {
            for (File d : all) Pack.delete(d);
            return;
        }
        // Se quedó tres veces sin abrir: no se vuelve a intentar.
        int trying = notes.getInt("probando", 0);
        if (trying > 0 && notes.getInt("veces", 0) >= 3) forget(trying);
        int bad = notes.getInt("mala", 0);
        for (File d : all) {
            int n = code(d);
            if (n <= installed || n == bad) Pack.delete(d);
            else if (n > now) {
                try {
                    nowName = Pack.label(d)[1];
                    now = n;
                    root = d;
                } catch (IOException | RuntimeException e) {
                    Pack.delete(d);
                }
            }
        }
        if (root != null && notes.getInt("buena", 0) != now) {
            int times = notes.getInt("probando", 0) == now ? notes.getInt("veces", 0) : 0;
            notes.edit().putInt("probando", now).putInt("veces", times + 1).commit();
        }
    }

    private void forget(int n) {
        notes.edit().putInt("mala", n).remove("probando").remove("veces").commit();
    }

    /** La página abrió bien. Lo anterior ya no hace falta. */
    void good() {
        if (root == null) return;
        notes.edit().putInt("buena", now).remove("probando").remove("veces").apply();
        File[] all = home.listFiles();
        if (all != null) for (File d : all) if (code(d) < now) Pack.delete(d);
    }

    /** La página no abrió. Si era una versión bajada, se vuelve a la anterior y responde que sí. */
    boolean failed() {
        if (root == null) return false;
        forget(now);
        return true;
    }

    String version() {
        return nowName;
    }

    /** `asked`: la persona lo pidió, así que siempre se le responde. */
    void look(final boolean asked, final Told on) {
        if (store) return;
        synchronized (this) {
            if (busy) return;
            busy = true;
        }
        new Thread(new Runnable() {
            @Override public void run() {
                String[] r;
                try {
                    r = fetch();
                } catch (Exception e) {
                    r = new String[] {"sin internet", ""};
                }
                synchronized (News.this) {
                    busy = false;
                }
                if (asked || r[0].equals("lista") || r[0].equals("instalar")) on.told(r[0], r[1]);
            }
        }).start();
    }

    private String[] fetch() throws Exception {
        String base = app.getString(R.string.novedades);
        ByteArrayOutputStream text = new ByteArrayOutputStream();
        get(base + "novedad.json?" + System.currentTimeMillis() / 60000, text, 1 << 16);
        JSONObject o = new JSONObject(text.toString("UTF-8"));
        int code = o.getInt("code");
        String name = o.getString("name");
        if (code <= now || code == notes.getInt("mala", 0)) return new String[] {"al dia", nowName};
        // Trae algo que esta app instalada no sabe hacer.
        if (o.optInt("needs") > installed) return new String[] {"instalar", name};
        File done = new File(home, String.valueOf(code));
        if (done.exists()) return new String[] {"lista", name};

        File zip = new File(app.getCacheDir(), "novedad.zip");
        File tmp = new File(home, "bajando");
        try {
            try (OutputStream out = new FileOutputStream(zip)) {
                get(base + "novedad-" + code + ".zip", out, Pack.MAX);
            }
            if (!Pack.signed(zip, Base64.decode(o.getString("sign"), Base64.DEFAULT), key())) throw new IOException("firma");
            Pack.delete(tmp);
            tmp.mkdirs();
            Pack.open(zip, tmp);
            if (Integer.parseInt(Pack.label(tmp)[0].trim()) != code || !new File(tmp, "index.html").exists()) throw new IOException("contenido");
            if (!tmp.renameTo(done)) throw new IOException("guardar");
        } finally {
            zip.delete();
            Pack.delete(tmp);
        }
        return new String[] {"lista", name};
    }

    private static void get(String url, OutputStream to, long max) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(15000);
        c.setReadTimeout(30000);
        c.setUseCaches(false);
        try {
            if (c.getResponseCode() != 200) throw new IOException("respuesta " + c.getResponseCode());
            try (InputStream in = c.getInputStream()) {
                byte[] b = new byte[65536];
                long total = 0;
                for (int n; (n = in.read(b)) > 0; ) {
                    if ((total += n) > max) throw new IOException("tamaño");
                    to.write(b, 0, n);
                }
            }
        } finally {
            c.disconnect();
        }
    }

    @SuppressWarnings("deprecation")
    private PublicKey key() throws Exception {
        PackageManager m = app.getPackageManager();
        Signature[] s = Build.VERSION.SDK_INT >= 28
            ? m.getPackageInfo(app.getPackageName(), PackageManager.GET_SIGNING_CERTIFICATES).signingInfo.getApkContentsSigners()
            : m.getPackageInfo(app.getPackageName(), PackageManager.GET_SIGNATURES).signatures;
        return CertificateFactory.getInstance("X.509").generateCertificate(new ByteArrayInputStream(s[0].toByteArray())).getPublicKey();
    }
}
