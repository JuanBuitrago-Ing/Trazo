package app.trazo.cuadernos;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.window.OnBackInvokedCallback;
import android.window.OnBackInvokedDispatcher;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.Collections;

/** Muestra Trazo, que va completo dentro del APK o en una versión más nueva ya bajada, y le presta lo que solo Android puede hacer. */
public class Main extends Activity {
    /** Dirección inventada: nunca sale a internet. Al ser https, deja guardar y usar el micrófono. */
    static final String HOST = "app.trazo.localhost";
    private static final int PICK = 1;
    private static final int MIC = 2;
    private static final int SAVE_AS = 3;

    private WebView web;
    private ValueCallback<Uri[]> picking;
    private PermissionRequest asking;
    private File saving;
    private boolean full;
    private News news;
    private long looked;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        news = new News(this);
        web = new WebView(this);
        if (Build.VERSION.SDK_INT >= 35) setContentView(insideBars(web));
        else setContentView(web);
        if (Build.VERSION.SDK_INT >= 33) listenBack();
        web.setBackgroundColor(getColor(R.color.fondo));
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setVerticalScrollBarEnabled(false);
        web.setHorizontalScrollBarEnabled(false);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setSupportZoom(false);
        s.setTextZoom(100);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        web.setWebViewClient(new Client());
        web.setWebChromeClient(new Chrome());
        web.addJavascriptInterface(new Bridge(), "TrazoAndroid");
        web.loadUrl("https://" + HOST + "/index.html");
    }

    // ---------- archivos de la app ----------

    static String mime(String path) {
        String ext = path.substring(path.lastIndexOf('.') + 1);
        switch (ext) {
            case "html": return "text/html";
            case "js": case "mjs": return "text/javascript";
            case "css": return "text/css";
            case "svg": return "image/svg+xml";
            case "png": return "image/png";
            case "woff2": return "font/woff2";
            case "wasm": return "application/wasm";
            case "webmanifest": case "json": return "application/json";
            default: return "application/octet-stream";
        }
    }

    WebResourceResponse serve(Uri url) {
        String path = url.getPath();
        if (path == null || path.equals("/")) path = "/index.html";
        String type = mime(path);
        boolean text = type.startsWith("text/") || type.endsWith("json") || type.endsWith("xml");
        try {
            InputStream in;
            if (news.root == null) in = getAssets().open("www" + path);
            else {
                File f = new File(news.root, path);
                if (!f.getCanonicalPath().startsWith(news.root.getCanonicalPath() + File.separator)) throw new IOException("ruta");
                in = new FileInputStream(f);
            }
            return new WebResourceResponse(type, text ? "utf-8" : null, 200, "OK", Collections.singletonMap("Cache-Control", "no-cache"), in);
        } catch (IOException e) {
            return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", Collections.<String, String>emptyMap(), new java.io.ByteArrayInputStream(new byte[0]));
        }
    }

    private class Client extends WebViewClient {
        @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
            return HOST.equals(r.getUrl().getHost()) ? serve(r.getUrl()) : null;
        }

        @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
            if (HOST.equals(r.getUrl().getHost())) return false;
            // Los enlaces se abren en el navegador, no encima de la app.
            try {
                startActivity(new Intent(Intent.ACTION_VIEW, r.getUrl()));
            } catch (ActivityNotFoundException e) { /* no hay navegador */ }
            return true;
        }

        @Override public void onPageFinished(final WebView v, String url) {
            v.postDelayed(new Runnable() {
                @Override public void run() {
                    if (web != v || isFinishing()) return;
                    v.evaluateJavascript("!!(document.getElementById('app')||{}).firstChild", new ValueCallback<String>() {
                        @Override public void onReceiveValue(String ok) {
                            if (isFinishing()) return;
                            if ("true".equals(ok)) {
                                news.good();
                                look(false);
                            } else if (news.failed()) recreate();
                            else if ("false".equals(ok)) tooOld();
                        }
                    });
                }
            }, 6000);
        }

        @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
            // Si Android cerró la página por falta de memoria, se abre de nuevo. Lo escrito ya está guardado.
            web = null;
            recreate();
            return true;
        }
    }

    // ---------- versiones nuevas ----------

    private void look(boolean asked) {
        looked = System.currentTimeMillis();
        news.look(asked, new News.Told() {
            @Override public void told(final String what, final String name) {
                runOnUiThread(new Runnable() {
                    @Override public void run() {
                        if (web != null) web.evaluateJavascript("window.trazoNovedad&&window.trazoNovedad(" + org.json.JSONObject.quote(what) + "," + org.json.JSONObject.quote(name) + ")", null);
                    }
                });
            }
        });
    }

    private void tooOld() {
        new AlertDialog.Builder(this)
            .setTitle("Falta una actualización")
            .setMessage("Trazo necesita una versión más nueva de WebView. Actualiza “Android System WebView” o “Huawei WebView” desde la tienda de apps de tu tablet y vuelve a abrir Trazo.")
            .setPositiveButton("Entendido", null)
            .show();
    }

    // ---------- fotos, PDF y micrófono ----------

    private class Chrome extends WebChromeClient {
        @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> done, FileChooserParams p) {
            if (picking != null) picking.onReceiveValue(null);
            picking = done;
            String type = "*/*";
            for (String a : p.getAcceptTypes()) {
                // Las copias de Trazo no tienen un tipo propio: se muestran todos los archivos.
                if (a.contains("json")) {
                    type = "*/*";
                    break;
                }
                if (a.contains("/")) type = a;
            }
            Intent i = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType(type);
            try {
                startActivityForResult(i, PICK);
            } catch (ActivityNotFoundException e) {
                picking = null;
                return false;
            }
            return true;
        }

        @Override public void onPermissionRequest(final PermissionRequest r) {
            runOnUiThread(new Runnable() {
                @Override public void run() {
                    boolean mic = HOST.equals(r.getOrigin().getHost());
                    for (String x : r.getResources()) mic &= PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(x);
                    if (!mic) r.deny();
                    else if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) r.grant(r.getResources());
                    else {
                        asking = r;
                        requestPermissions(new String[] {Manifest.permission.RECORD_AUDIO}, MIC);
                    }
                }
            });
        }
    }

    @Override public void onRequestPermissionsResult(int code, String[] names, int[] results) {
        if (code != MIC || asking == null) return;
        if (results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED) asking.grant(asking.getResources());
        else asking.deny();
        asking = null;
    }

    @Override protected void onActivityResult(int code, int result, Intent data) {
        Uri uri = result == RESULT_OK && data != null ? data.getData() : null;
        if (code == PICK && picking != null) {
            picking.onReceiveValue(uri == null ? null : new Uri[] {uri});
            picking = null;
        }
        if (code == SAVE_AS && saving != null) {
            boolean ok = false;
            if (uri != null) {
                try {
                    copy(saving, uri);
                    ok = true;
                } catch (IOException e) { /* se avisa abajo */ }
            }
            saving.delete();
            saving = null;
            answer(uri == null ? "cancelado" : ok ? "descargado" : "error");
        }
    }

    // ---------- guardar y compartir ----------

    private void copy(File from, Uri to) throws IOException {
        try (InputStream in = new FileInputStream(from); OutputStream out = getContentResolver().openOutputStream(to)) {
            if (out == null) throw new IOException("sin destino");
            byte[] b = new byte[65536];
            for (int n; (n = in.read(b)) > 0; ) out.write(b, 0, n);
        }
    }

    private void answer(final String r) {
        if (web != null) web.evaluateJavascript("window.trazoGuardado&&window.trazoGuardado('" + r + "')", null);
    }

    private void share(File f) {
        Uri uri = Shared.uriFor(f);
        Intent i = new Intent(Intent.ACTION_SEND).setType(Shared.typeOf(f.getName())).putExtra(Intent.EXTRA_STREAM, uri).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        i.setClipData(ClipData.newRawUri(null, uri));
        startActivity(Intent.createChooser(i, null));
        answer("compartido");
    }

    private void download(File f) {
        if (Build.VERSION.SDK_INT < 29) {
            // Antes de Android 10 la persona elige la carpeta y así no hace falta otro permiso.
            saving = f;
            startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(Shared.typeOf(f.getName())).putExtra(Intent.EXTRA_TITLE, f.getName()), SAVE_AS);
            return;
        }
        ContentValues v = new ContentValues();
        v.put(MediaStore.MediaColumns.DISPLAY_NAME, f.getName());
        v.put(MediaStore.MediaColumns.MIME_TYPE, Shared.typeOf(f.getName()));
        v.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/Trazo");
        Uri uri = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
        try {
            if (uri == null) throw new IOException("sin destino");
            copy(f, uri);
            answer("descargado");
        } catch (IOException e) {
            if (uri != null) getContentResolver().delete(uri, null, null);
            answer("error");
        }
        f.delete();
    }

    /** Lo que la página le puede pedir a Android. */
    class Bridge {
        private File file;
        private OutputStream out;

        @JavascriptInterface public synchronized boolean start(String name) {
            try {
                close();
                File dir = Shared.folder(Main.this);
                dir.mkdirs();
                // Lo que se compartió hace rato ya no hace falta.
                File[] old = dir.listFiles();
                if (old != null) for (File f : old) if (System.currentTimeMillis() - f.lastModified() > 3600_000L) f.delete();
                file = new File(dir, new File(name.replace('/', ' ')).getName());
                out = new FileOutputStream(file);
                return true;
            } catch (IOException e) {
                return false;
            }
        }

        @JavascriptInterface public synchronized boolean chunk(String base64) {
            try {
                out.write(Base64.decode(base64, Base64.DEFAULT));
                return true;
            } catch (IOException | RuntimeException e) {
                return false;
            }
        }

        @JavascriptInterface public synchronized void end(final boolean share) {
            boolean ok = close() && file != null;
            final File f = file;
            file = null;
            final boolean ready = ok;
            runOnUiThread(new Runnable() {
                @Override public void run() {
                    try {
                        if (!ready) answer("error");
                        else if (share) share(f);
                        else download(f);
                    } catch (RuntimeException e) {
                        answer("error");
                    }
                }
            });
        }

        private boolean close() {
            if (out == null) return false;
            try {
                out.close();
                return true;
            } catch (IOException e) {
                return false;
            } finally {
                out = null;
            }
        }

        /** Que la pantalla no se apague mientras se graba. */
        @JavascriptInterface public void awake(final boolean on) {
            runOnUiThread(new Runnable() {
                @Override public void run() {
                    if (on) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                    else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                }
            });
        }

        @JavascriptInterface public String version() {
            return news.version();
        }

        /** La página avisa que abrió bien. */
        @JavascriptInterface public void ready() {
            runOnUiThread(new Runnable() {
                @Override public void run() {
                    news.good();
                }
            });
        }

        @JavascriptInterface public boolean store() {
            return news.store;
        }

        /** Busca una versión nueva. Responde en `trazoNovedad`. */
        @JavascriptInterface public void look() {
            runOnUiThread(new Runnable() {
                @Override public void run() {
                    Main.this.look(true);
                }
            });
        }

        /** Vuelve a abrir la app con la versión que ya se bajó. */
        @JavascriptInterface public void renew() {
            runOnUiThread(new Runnable() {
                @Override public void run() {
                    recreate();
                }
            });
        }

        @JavascriptInterface public void fullscreen() {
            runOnUiThread(new Runnable() {
                @Override public void run() {
                    full = !full;
                    showBars();
                }
            });
        }
    }

    // ---------- pantalla ----------

    private void showBars() {
        View v = getWindow().getDecorView();
        int hide = View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY;
        int now = v.getSystemUiVisibility();
        v.setSystemUiVisibility(full ? now | hide : now & ~hide);
    }

    @Override public void onWindowFocusChanged(boolean has) {
        super.onWindowFocusChanged(has);
        if (has && full) showBars();
    }

    /** Desde Android 15 la app ocupa toda la pantalla: este marco la deja entre las barras, el recorte de la cámara y el teclado. */
    private View insideBars(View v) {
        FrameLayout frame = new FrameLayout(this);
        frame.setBackgroundColor(getColor(R.color.fondo));
        frame.addView(v);
        frame.setOnApplyWindowInsetsListener(new View.OnApplyWindowInsetsListener() {
            @Override public WindowInsets onApplyWindowInsets(View f, WindowInsets w) {
                Insets i = w.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                f.setPadding(i.left, i.top, i.right, i.bottom);
                return WindowInsets.CONSUMED;
            }
        });
        return frame;
    }

    /** Desde Android 16 ya no se llama a onBackPressed. */
    private void listenBack() {
        getOnBackInvokedDispatcher().registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, new OnBackInvokedCallback() {
            @Override public void onBackInvoked() {
                back();
            }
        });
    }

    @Override public void onBackPressed() {
        back();
    }

    private void back() {
        if (web != null && web.canGoBack()) web.goBack();
        else moveTaskToBack(true);
    }

    @Override protected void onResume() {
        super.onResume();
        if (web != null) web.onResume();
        // Mucha gente nunca cierra la app: también se busca al volver a ella.
        if (looked > 0 && System.currentTimeMillis() - looked > 3600_000L) look(false);
    }

    @Override protected void onPause() {
        // La página guarda lo pendiente cuando deja de verse.
        if (web != null) web.onPause();
        super.onPause();
    }

    @Override protected void onDestroy() {
        if (web != null) web.destroy();
        web = null;
        super.onDestroy();
    }
}
