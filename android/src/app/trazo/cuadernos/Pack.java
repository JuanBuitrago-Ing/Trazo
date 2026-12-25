package app.trazo.cuadernos;

import java.io.BufferedInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.security.GeneralSecurityException;
import java.security.PublicKey;
import java.security.Signature;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

/** Una versión nueva de la app en un .zip firmado. No usa nada de Android, para poder probarla aparte. */
final class Pack {
    /** Primera línea: el código. Segunda: el nombre de la versión. */
    static final String LABEL = "version.txt";
    static final long MAX = 60L << 20;

    private Pack() {}

    /** Solo vale si lo firmó la misma llave que firmó la app instalada. */
    static boolean signed(File zip, byte[] sign, PublicKey key) throws IOException {
        try (InputStream in = new FileInputStream(zip)) {
            Signature s = Signature.getInstance("SHA256with" + ("EC".equals(key.getAlgorithm()) ? "ECDSA" : key.getAlgorithm()));
            s.initVerify(key);
            byte[] b = new byte[65536];
            for (int n; (n = in.read(b)) > 0; ) s.update(b, 0, n);
            return s.verify(sign);
        } catch (GeneralSecurityException e) {
            return false;
        }
    }

    static void open(File zip, File to) throws IOException {
        String root = to.getCanonicalPath() + File.separator;
        long total = 0;
        try (ZipInputStream in = new ZipInputStream(new BufferedInputStream(new FileInputStream(zip)))) {
            byte[] b = new byte[65536];
            for (ZipEntry e; (e = in.getNextEntry()) != null; ) {
                File f = new File(to, e.getName());
                // Ningún archivo puede salirse de la carpeta.
                if (!(f.getCanonicalPath() + File.separator).startsWith(root)) throw new IOException("ruta");
                if (e.isDirectory()) {
                    f.mkdirs();
                    continue;
                }
                f.getParentFile().mkdirs();
                try (OutputStream out = new FileOutputStream(f)) {
                    for (int n; (n = in.read(b)) > 0; ) {
                        if ((total += n) > MAX) throw new IOException("tamaño");
                        out.write(b, 0, n);
                    }
                }
            }
        }
    }

    static String[] label(File dir) throws IOException {
        return new String(Files.readAllBytes(new File(dir, LABEL).toPath()), StandardCharsets.UTF_8).trim().split("\n");
    }

    static void delete(File f) {
        File[] l = f.listFiles();
        if (l != null) for (File x : l) delete(x);
        f.delete();
    }
}
